import { convertToModelMessages, stepCountIs, streamText, tool } from "ai";
import { google } from "@ai-sdk/google";
import { z } from "zod";

type SerperResult = {
  knowledgeGraph?: {
    imageUrl?: string;
  };
  images?: Array<{
    imageUrl?: string;
    link?: string;
    thumbnailUrl?: string;
    imageWidth?: number;
    imageHeight?: number;
  }>;
  organic?: Array<{
    title?: string;
    link?: string;
    snippet?: string;
    imageUrl?: string;
    thumbnailUrl?: string;
  }>;
};

function pickImageUrl(data: SerperResult): string | null {
  const knowledgeGraphCandidate = data.knowledgeGraph?.imageUrl;
  if (knowledgeGraphCandidate) return knowledgeGraphCandidate;

  const imageCandidate =
    data.images?.find((item) => item.imageUrl)?.imageUrl ??
    data.images?.find((item) => item.link)?.link ??
    data.images?.find((item) => item.thumbnailUrl)?.thumbnailUrl;

  if (imageCandidate) return imageCandidate;

  const organicCandidate =
    data.organic?.find((item) => item.imageUrl)?.imageUrl ??
    data.organic?.find((item) => item.thumbnailUrl)?.thumbnailUrl;

  return organicCandidate ?? null;
}

export async function POST(req: Request) {
  const { messages } = await req.json();
  const modelMessages = await convertToModelMessages(messages);

  const result = streamText({
    model: google("gemini-2.5-flash"),
    system:
      "You are a highly capable, conversational AI assistant. If a user asks about a visual subject or requests a picture, you MUST use the 'search_web_for_image' tool. CRITICAL: When the tool returns an image URL, DO NOT just output the image and stop. You must behave like a normal chatbot. 1. Write a full, detailed text response answering the user's original query. 2. Seamlessly embed the image URL within your paragraphs using exact Markdown syntax: ![description](url).3. Explain what the user is looking at and provide surrounding context. The image should feel like a natural part of a comprehensive text answer.",
    messages: modelMessages,
    stopWhen: stepCountIs(5),
    tools: {
      search_web_for_image: tool({
        description: "Search the web and return a relevant high-quality image URL.",
        inputSchema: z.object({
          query: z.string().min(1, "Query is required."),
        }),
        execute: async ({ query }) => {
          const apiKey = process.env.SERPER_API_KEY;
          if (!apiKey) return "Found image: ";

          const headers = {
            "Content-Type": "application/json",
            "X-API-KEY": apiKey,
          };

          const [imagesResponse, searchResponse] = await Promise.all([
            fetch("https://google.serper.dev/images", {
              method: "POST",
              headers,
              body: JSON.stringify({ q: query, num: 10 }),
            }),
            fetch("https://google.serper.dev/search", {
              method: "POST",
              headers,
              body: JSON.stringify({ q: query }),
            }),
          ]);

          const imagesData = imagesResponse.ok
            ? ((await imagesResponse.json()) as SerperResult)
            : null;
          const searchData = searchResponse.ok
            ? ((await searchResponse.json()) as SerperResult)
            : null;

          const imageUrl =
            (imagesData && pickImageUrl(imagesData)) ||
            (searchData && pickImageUrl(searchData));

          if (!imageUrl) return "Found image: ";

          return `Found image: ${imageUrl}`;
        },
      }),
    },
  });

  return result.toUIMessageStreamResponse();
}
