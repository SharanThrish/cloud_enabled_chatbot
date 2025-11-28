import { useState, useRef, useEffect } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { toast } from "sonner";

export function ChatInterface() {
  const [currentSessionId, setCurrentSessionId] = useState<string>("");
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const messages = useQuery(api.chatbot.getMessages, 
    currentSessionId ? { sessionId: currentSessionId } : "skip"
  );
  const chatSessions = useQuery(api.chatbot.getChatSessions) || [];
  
  const sendMessage = useMutation(api.chatbot.sendMessage);
  const createNewSession = useMutation(api.chatbot.createNewSession);

  // Create initial session
  useEffect(() => {
    if (!currentSessionId) {
      createNewSession().then(sessionId => {
        setCurrentSessionId(sessionId);
      });
    }
  }, [createNewSession, currentSessionId]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !currentSessionId || isLoading) return;

    const messageText = message.trim();
    setMessage("");
    setIsLoading(true);

    try {
      await sendMessage({
        content: messageText,
        sessionId: currentSessionId,
        sessionTitle: messages?.length === 0 ? messageText.slice(0, 30) + "..." : undefined
      });
    } catch (error) {
      toast.error("Failed to send message");
      setMessage(messageText); // Restore message on error
    } finally {
      setIsLoading(false);
    }
  };

  const handleNewChat = async () => {
    try {
      const sessionId = await createNewSession();
      setCurrentSessionId(sessionId);
      setMessage("");
    } catch (error) {
      toast.error("Failed to create new chat");
    }
  };

  return (
    <div className="flex-1 flex">
      {/* Sidebar */}
      <div className="w-64 bg-white border-r border-gray-200 flex flex-col">
        <div className="p-4 border-b border-gray-200">
          <button
            onClick={handleNewChat}
            className="w-full px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors font-medium"
          >
            + New Chat
          </button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-2">
          <h3 className="text-sm font-medium text-gray-500 mb-2 px-2">Recent Chats</h3>
          {chatSessions.map((session) => (
            <button
              key={session._id}
              onClick={() => setCurrentSessionId(session.sessionId)}
              className={`w-full text-left p-2 rounded-lg mb-1 transition-colors ${
                currentSessionId === session.sessionId
                  ? "bg-blue-100 text-blue-700"
                  : "hover:bg-gray-100 text-gray-700"
              }`}
            >
              <div className="truncate text-sm">{session.title}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {!messages || messages.length === 0 ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-2xl">💬</span>
                </div>
                <h3 className="text-lg font-medium text-gray-800 mb-2">Start a conversation</h3>
                <p className="text-gray-600">Send a message to begin chatting with the AI assistant.</p>
              </div>
            </div>
          ) : (
            messages.map((msg, index) => (
              <div
                key={index}
                className={`flex ${msg.isBot ? "justify-start" : "justify-end"}`}
              >
                <div
                  className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                    msg.isBot
                      ? "bg-white border border-gray-200 text-gray-800"
                      : "bg-blue-500 text-white"
                  }`}
                >
                  {msg.isBot && (
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs">🤖</span>
                      <span className="text-xs font-medium text-gray-500">AI Assistant</span>
                    </div>
                  )}
                  <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                </div>
              </div>
            ))
          )}
          
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-white border border-gray-200 rounded-lg px-4 py-2 max-w-xs">
                <div className="flex items-center gap-2">
                  <span className="text-xs">🤖</span>
                  <span className="text-xs font-medium text-gray-500">AI Assistant</span>
                </div>
                <div className="flex items-center gap-1 mt-1">
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0.1s" }}></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0.2s" }}></div>
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>

        {/* Input Form */}
        <div className="border-t border-gray-200 p-4">
          <form onSubmit={handleSendMessage} className="flex gap-2">
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Type your message..."
              disabled={isLoading || !currentSessionId}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <button
              type="submit"
              disabled={!message.trim() || isLoading || !currentSessionId}
              className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
            >
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
