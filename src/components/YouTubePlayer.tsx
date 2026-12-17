'use client';

import { useEffect, useRef } from 'react';
import { PlaybackCommand } from '@/types/game';

interface YTPlayerInstance {
  loadVideoById: (opts: { videoId: string; startSeconds: number; endSeconds?: number }) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  unMute: () => void;
  setVolume: (volume: number) => void;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        config: {
          height: string;
          width: string;
          videoId: string;
          playerVars?: Record<string, number | string>;
          events?: {
            onReady?: () => void;
          };
        }
      ) => YTPlayerInstance;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YouTubePlayerProps {
  videoId: string;
  startSeconds: number;
  clipDuration: number;
  command: PlaybackCommand;
  autoPlay?: boolean;
}

export function YouTubePlayer({
  videoId,
  startSeconds,
  clipDuration,
  command,
  autoPlay = false,
}: YouTubePlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const readyRef = useRef(false);

  useEffect(() => {
    const loadScript = () => {
      if (window.YT?.Player) {
        initPlayer();
        return;
      }
      const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
      if (!existing) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        document.body.appendChild(tag);
      }
      const prevCallback = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prevCallback?.();
        initPlayer();
      };
    };

    const initPlayer = () => {
      if (!containerRef.current || !window.YT?.Player) return;
      if (playerRef.current) {
        playerRef.current.destroy();
      }
      readyRef.current = false;
      playerRef.current = new window.YT.Player(containerRef.current, {
        height: '100%',
        width: '100%',
        videoId,
        playerVars: {
          autoplay: autoPlay ? 1 : 0,
          start: startSeconds,
          end: startSeconds + clipDuration,
          controls: 1,
          rel: 0,
          modestbranding: 1,
        },
        events: {
          onReady: () => {
            readyRef.current = true;
            if (autoPlay && playerRef.current) {
              playerRef.current.unMute();
              playerRef.current.setVolume(100);
              playerRef.current.playVideo();
            }
          },
        },
      });
    };

    loadScript();

    return () => {
      playerRef.current?.destroy();
      playerRef.current = null;
      readyRef.current = false;
    };
  }, [videoId, startSeconds, clipDuration, autoPlay]);

  useEffect(() => {
    if (!readyRef.current || !playerRef.current) return;
    if (command.action === 'play') {
      playerRef.current.unMute();
      playerRef.current.playVideo();
    } else if (command.action === 'pause') {
      playerRef.current.pauseVideo();
    } else if (command.action === 'restart') {
      playerRef.current.unMute();
      playerRef.current.seekTo(startSeconds, true);
      playerRef.current.playVideo();
    }
  }, [command, startSeconds]);

  return (
    <div className="aspect-video w-full overflow-hidden rounded-2xl border border-zinc-700 bg-black shadow-2xl">
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
}
