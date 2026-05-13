import type { GhlClient } from "./client.js";

export interface BlogPostInput {
  locationId: string;
  blogId: string;
  authorId: string;
  title: string;
  description: string;
  rawHTML: string;
  urlSlug: string;
  imageUrl?: string;
  tags?: string[];
  categories?: string[];
  status?: "PUBLISHED" | "DRAFT" | "SCHEDULED";
  publishedAt?: string;
}

interface BlogPostResponse {
  blogPost: { id: string; urlSlug: string };
}

export async function createBlogPost(client: GhlClient, input: BlogPostInput): Promise<BlogPostResponse> {
  return client.post<BlogPostResponse>("/blogs/posts", {
    locationId: input.locationId,
    blogId: input.blogId,
    author: input.authorId,
    title: input.title,
    description: input.description,
    rawHTML: input.rawHTML,
    urlSlug: input.urlSlug,
    imageUrl: input.imageUrl,
    tags: input.tags ?? [],
    categories: input.categories ?? [],
    status: input.status ?? "PUBLISHED",
    publishedAt: input.publishedAt ?? new Date().toISOString(),
  });
}
