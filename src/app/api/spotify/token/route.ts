import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export async function GET() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get('spotify_access_token')?.value;
  const refreshToken = cookieStore.get('spotify_refresh_token')?.value;

  if (accessToken) {
    return NextResponse.json({ connected: true, accessToken });
  }

  if (!refreshToken) {
    return NextResponse.json({ connected: false, accessToken: null });
  }

  const clientId = process.env.SPOTIFY_CLIENT_ID!;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET!;
  const authHeader = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authHeader}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    }),
  });

  if (!res.ok) {
    return NextResponse.json({ connected: false, accessToken: null });
  }

  const data = (await res.json()) as { access_token: string; expires_in: number };
  const response = NextResponse.json({ connected: true, accessToken: data.access_token });
  response.cookies.set('spotify_access_token', data.access_token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: data.expires_in,
  });

  return response;
}
