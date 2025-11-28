import { v } from "convex/values";
import { query, mutation, action } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { api } from "./_generated/api";
import OpenAI from "openai";

const openai = new OpenAI({
  baseURL: process.env.CONVEX_OPENAI_BASE_URL,
  apiKey: process.env.CONVEX_OPENAI_API_KEY,
});

export const getMessages = query({
  args: { sessionId: v.string() },
  handler: async (ctx, args) => {
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .order("asc")
      .collect();
    
    return messages;
  },
});

export const getChatSessions = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    
    if (userId) {
      return await ctx.db
        .query("chatSessions")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .order("desc")
        .collect();
    } else {
      // For anonymous users, return empty array
      return [];
    }
  },
});

export const sendMessage = mutation({
  args: { 
    content: v.string(), 
    sessionId: v.string(),
    sessionTitle: v.optional(v.string())
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    
    // Create session if it doesn't exist
    const existingSession = await ctx.db
      .query("chatSessions")
      .withIndex("by_session_id", (q) => q.eq("sessionId", args.sessionId))
      .unique();
    
    if (!existingSession) {
      await ctx.db.insert("chatSessions", {
        userId: userId || undefined,
        sessionId: args.sessionId,
        title: args.sessionTitle || "New Chat",
      });
    }
    
    // Insert user message
    await ctx.db.insert("messages", {
      content: args.content,
      isBot: false,
      userId: userId || undefined,
      sessionId: args.sessionId,
    });
    
    // Schedule bot response
    await ctx.scheduler.runAfter(0, api.chatbot.generateBotResponse, {
      sessionId: args.sessionId,
      userMessage: args.content,
    });
  },
});

export const generateBotResponse = action({
  args: { 
    sessionId: v.string(),
    userMessage: v.string()
  },
  handler: async (ctx, args) => {
    try {
      // Get recent conversation history
      const messages = await ctx.runQuery(api.chatbot.getMessages, {
        sessionId: args.sessionId,
      });
      
      // Prepare conversation context for OpenAI
      const conversationHistory = messages.slice(-10).map(msg => ({
        role: msg.isBot ? "assistant" as const : "user" as const,
        content: msg.content,
      }));
      
      // Add system message
      const systemMessage = {
        role: "system" as const,
        content: "You are a helpful AI assistant. Be concise, friendly, and informative in your responses."
      };
      
      const response = await openai.chat.completions.create({
        model: "gpt-4.1-nano",
        messages: [systemMessage, ...conversationHistory],
        max_tokens: 500,
        temperature: 0.7,
      });
      
      const botResponse = response.choices[0]?.message?.content || "I'm sorry, I couldn't generate a response.";
      
      // Save bot response
      await ctx.runMutation(api.chatbot.saveBotMessage, {
        content: botResponse,
        sessionId: args.sessionId,
      });
      
    } catch (error) {
      console.error("Error generating bot response:", error);
      
      // Save error message
      await ctx.runMutation(api.chatbot.saveBotMessage, {
        content: "I'm sorry, I'm having trouble responding right now. Please try again.",
        sessionId: args.sessionId,
      });
    }
  },
});

export const saveBotMessage = mutation({
  args: {
    content: v.string(),
    sessionId: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    
    await ctx.db.insert("messages", {
      content: args.content,
      isBot: true,
      userId: userId || undefined,
      sessionId: args.sessionId,
    });
  },
});

export const createNewSession = mutation({
  args: {},
  handler: async (ctx) => {
    const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    return sessionId;
  },
});
