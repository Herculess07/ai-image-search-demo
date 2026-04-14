"use client";

import React from "react";
import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type ContentBlock =
  | { type: "text"; content: string }
  | { type: "images"; images: Array<{ alt: string; url: string }> };

function buildContentBlocks(content: string): ContentBlock[] {
  const imageRegex = /!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g;
  const blocks: ContentBlock[] = [];
  let lastIndex = 0;

  let match = imageRegex.exec(content);
  while (match) {
    const [fullMatch, alt, url] = match;
    const matchStart = match.index;
    const matchEnd = matchStart + fullMatch.length;
    const textBefore = content.slice(lastIndex, matchStart);

    if (textBefore.length > 0) {
      blocks.push({ type: "text", content: textBefore });
    }

    const previousBlock = blocks[blocks.length - 1];
    const hasOnlyWhitespaceBetweenImages =
      textBefore.length > 0 && textBefore.trim().length === 0 && previousBlock?.type === "images";

    if (hasOnlyWhitespaceBetweenImages && previousBlock.type === "images") {
      previousBlock.images.push({ alt: alt || "Generated image", url });
    } else {
      blocks.push({
        type: "images",
        images: [{ alt: alt || "Generated image", url }],
      });
    }

    lastIndex = matchEnd;
    match = imageRegex.exec(content);
  }

  const trailingText = content.slice(lastIndex);
  if (trailingText.length > 0) {
    blocks.push({ type: "text", content: trailingText });
  }

  return blocks.length > 0 ? blocks : [{ type: "text", content }];
}

export default function Page() {
  const { messages, sendMessage, status } = useChat();
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages.length, status]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = input.trim();
    if (!text || status !== "ready") return;

    setInput("");
    await sendMessage({ text });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSubmit(event as unknown as FormEvent<HTMLFormElement>);
    }
  };

  return (
    <main className="flex h-screen bg-[#f7f7f8] text-slate-900">
      <aside className="hidden w-64 flex-col border-r border-slate-200 bg-[#ececf1] p-3 md:flex">
        <div className="mb-4 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white">
          + New chat
        </div>
        <div className="space-y-2 text-sm text-slate-700">
          <div className="rounded-md bg-white px-3 py-2 shadow-sm">Web Search Chat</div>
        </div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
          <h1 className="text-sm font-semibold sm:text-base">Web Search Assistant</h1>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-600">
            {status === "ready" ? "Ready" : "Thinking..."}
          </span>
        </header>

        <div ref={scrollRef} className="flex-1 overflow-y-auto">
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
            {messages.length === 0 ? (
              <div className="mt-12 text-center">
                <h2 className="text-2xl font-semibold text-slate-800">How can I help you today?</h2>
                <p className="mt-2 text-sm text-slate-500">
                  Ask for text answers or request an image and I will search it.
                </p>
              </div>
            ) : (
              messages.map((message) => {
                const isUser = message.role === "user";
                const markdownContent = message.parts
                  .filter((part) => part.type === "text")
                  .map((part) => part.text)
                  .join("");
                const fallbackContent =
                  "content" in message && typeof message.content === "string"
                    ? message.content
                    : "";
                const combinedContent = markdownContent || fallbackContent;
                const contentBlocks = buildContentBlocks(combinedContent);

                return (
                  <article key={message.id} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`w-full rounded-2xl px-4 py-3 sm:w-auto sm:max-w-[85%] ${
                        isUser ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-900"
                      }`}
                    >
                      {contentBlocks.map((block, blockIndex) => {
                        if (block.type === "images") {
                          return (
                            <div key={`images-${blockIndex}`} className="my-3 overflow-x-auto">
                              <div className="flex w-max min-w-full gap-3 pb-1">
                                {block.images.map((image, imageIndex) => (
                                  <div
                                    key={`${image.url}-${imageIndex}`}
                                    className="w-[220px] shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm"
                                  >
                                    <img
                                      src={image.url}
                                      alt={image.alt}
                                      className="block h-40 w-full object-cover"
                                      loading="lazy"
                                    />
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={`text-${blockIndex}`}
                            className={`prose prose-sm max-w-none break-words ${isUser ? "prose-invert" : "prose-slate"}`}
                          >
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                              {block.content}
                            </ReactMarkdown>
                          </div>
                        );
                      })}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>

        <footer className="border-t border-slate-200 bg-white p-4">
          <form onSubmit={handleSubmit} className="mx-auto w-full max-w-3xl">
            <div className="flex items-end gap-2 rounded-2xl border border-slate-300 bg-white p-2 shadow-sm">
              <textarea
                name="prompt"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Message Web Search Assistant..."
                rows={1}
                className="max-h-44 min-h-[44px] flex-1 resize-none rounded-xl border-0 px-3 py-2 text-sm outline-none placeholder:text-slate-400"
              />
              <button
                type="submit"
                disabled={status !== "ready" || input.trim().length === 0}
                className="h-10 rounded-xl bg-slate-900 px-4 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                Send
              </button>
            </div>
            <p className="mt-2 text-center text-xs text-slate-500">
              Press Enter to send, Shift+Enter for a new line.
            </p>
          </form>
        </footer>
      </section>
    </main>
  );
}
