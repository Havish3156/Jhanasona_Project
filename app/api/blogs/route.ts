// app/api/blogs/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const all = req.nextUrl.searchParams.get('all') === 'true';
  const blogs = await db.getBlogs(!all);
  return NextResponse.json({ success: true, data: blogs });
}

export async function POST(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  const body = await req.json();
  const blog = await db.createBlog({
    title: body.title,
    excerpt: body.excerpt,
    content: body.content,
    author: body.author || 'JhanaSona Team',
    date: new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
    imageUrl: body.imageUrl || '',
    category: body.category || 'General',
    readTimeMinutes: Number(body.readTimeMinutes || 3),
    published: body.published ?? false,
    pushedToApp: false,
    pushedAt: null,
  });
  return NextResponse.json({ success: true, data: blog }, { status: 201 });
}
