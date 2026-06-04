import React, { useState, useEffect, useRef } from "react";
import { 
  Plus, Search, Send, Bot, User, MessageSquare, Menu, X, LogOut, Copy, Check 
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import "./App.css";

export default function App() {
  const [user, setUser] = useState(localStorage.getItem("ai_user") || null);
  const [isLogin, setIsLogin] = useState(true);
  const [authForm, setAuthForm] = useState({ username: "", password: "" });
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [chats, setChats] = useState(
    () =>
      JSON.parse(
        localStorage.getItem(`chats_${localStorage.getItem("ai_user")}`)
      ) || []
  );
  const [activeChatId, setActiveChatId] = useState(null);
  const [input, setInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isConnected, setIsConnected] = useState(false);

  const [copiedIndex, setCopiedIndex] = useState(null);

  const socketRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const activeChatIdRef = useRef(null);

  useEffect(() => {
    activeChatIdRef.current = activeChatId;
  }, [activeChatId]);

  // AUTO SCROLL
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({
        top: scrollContainerRef.current.scrollHeight,
        behavior: "smooth"
      });
    }
  }, [chats, activeChatId]);

  // WEBSOCKET
  useEffect(() => {
    if (!user) return;

    const ws = new WebSocket(
  "wss://vatsallath-ai-chatbot-backend.hf.space/chat"
);
    socketRef.current = ws;

    ws.onopen = () => setIsConnected(true);

    ws.onmessage = (event) => {
      setChats((prev) =>
        prev.map((chat) => {
          if (chat.id === activeChatIdRef.current) {
            const messages = [...chat.messages];
            const last = messages[messages.length - 1];

            if (last && last.role === "assistant") {
              last.content += event.data;
              return { ...chat, messages };
            }

            return {
              ...chat,
              messages: [...messages, { role: "assistant", content: event.data }]
            };
          }
          return chat;
        })
      );
    };

    return () => ws.close();
  }, [user]);

  useEffect(() => {
    if (user) {
      localStorage.setItem(`chats_${user}`, JSON.stringify(chats));
    }
  }, [chats, user]);

  // AUTH
  const handleAuth = async (e) => {
    e.preventDefault();
    const endpoint = isLogin ? "login" : "signup";

    try {
      const res = await fetch(
  `https://vatsallath-ai-chatbot-backend.hf.space/${endpoint}`,
  {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(authForm)
      });

      const data = await res.json();

      if (res.ok) {
        if (isLogin) {
          setUser(data.username);
          localStorage.setItem("ai_user", data.username);
        } else {
          setIsLogin(true);
          alert("Signup successful! Please login.");
        }
      } else {
        alert(data.detail);
      }
    } catch {
      alert("Connection error.");
    }
  };

  const handleSend = () => {
    if (!input.trim() || !isConnected) return;

    const currentInput = input;
    setInput("");

    if (!activeChatId) {
      const id = uuidv4();
      setChats((prev) => [
        {
          id,
          title: currentInput.slice(0, 30),
          messages: [{ role: "user", content: currentInput }]
        },
        ...prev
      ]);
      setActiveChatId(id);
      setTimeout(() => socketRef.current.send(currentInput), 100);
    } else {
      setChats((prev) =>
        prev.map((c) =>
          c.id === activeChatId
            ? {
                ...c,
                messages: [...c.messages, { role: "user", content: currentInput }]
              }
            : c
        )
      );
      socketRef.current.send(currentInput);
    }
  };

  // COPY HANDLER WITH CHECK ICON FEEDBACK
  const handleCopy = async (text, index) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch {
      alert("Failed to copy");
    }
  };

  if (!user)
    return (
      <div className="auth-container">
        <div className="auth-card">
          <Bot size={40} className="auth-logo" />
          <h1>{isLogin ? "Welcome back" : "Create account"}</h1>
          <form onSubmit={handleAuth}>
            <input
              placeholder="Username"
              required
              onChange={(e) =>
                setAuthForm({ ...authForm, username: e.target.value })
              }
            />
            <input
              type="password"
              placeholder="Password"
              required
              onChange={(e) =>
                setAuthForm({ ...authForm, password: e.target.value })
              }
            />
            <button type="submit">
              {isLogin ? "Log In" : "Sign Up"}
            </button>
          </form>
          <p className="toggle-auth" onClick={() => setIsLogin(!isLogin)}>
            {isLogin ? "Need an account? Sign up" : "Have an account? Log in"}
          </p>
        </div>
      </div>
    );

  const activeChat = chats.find((c) => c.id === activeChatId);

  return (
    <div className="app-container">
      <aside className={`sidebar ${sidebarOpen ? "open" : "closed"}`}>
        <div className="sidebar-header">
          <span className="brand">AI Assistant</span>
          <button className="icon-btn" onClick={() => setSidebarOpen(false)}>
            <X size={20} />
          </button>
        </div>

        <button className="new-chat-btn" onClick={() => setActiveChatId(null)}>
          <Plus size={18} /> New chat
        </button>

        <div className="search-bar">
          <Search size={16} />
          <input
            placeholder="Search chats..."
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="history">
          {chats
            .filter((c) =>
              c.title.toLowerCase().includes(searchQuery.toLowerCase())
            )
            .map((chat) => (
              <div
                key={chat.id}
                className={`history-item ${
                  activeChatId === chat.id ? "active" : ""
                }`}
                onClick={() => setActiveChatId(chat.id)}
              >
                <MessageSquare size={16} />
                <span>{chat.title}</span>
              </div>
            ))}
        </div>

        <button
          className="logout-btn"
          onClick={() => {
            localStorage.clear();
            window.location.reload();
          }}
        >
          <LogOut size={16} /> Logout
        </button>
      </aside>

      <main className="main-panel">
        {!sidebarOpen && (
          <button className="menu-btn" onClick={() => setSidebarOpen(true)}>
            <Menu size={24} />
          </button>
        )}

        {!activeChat ? (
          <div className="home-view">
            <h1>Hi {user},</h1>
            <h2 className="dim">How can I help you today?</h2>
            <div className="home-input">
              <input
                value={input}
                placeholder="Ask anything..."
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSend()}
              />
              <button
                onClick={handleSend}
                disabled={!input.trim()}
                className="send-circle"
              >
                <Send size={18} color="white" />
              </button>
            </div>
          </div>
        ) : (
          <div className="chat-view">
            <div className="messages-scroll" ref={scrollContainerRef}>
              {activeChat.messages.map((msg, i) => (
                <div key={i} className={`msg-row ${msg.role}`}>
                  <div className="avatar-box">
                    {msg.role === "user" ? <User size={18} /> : <Bot size={18} />}
                  </div>

                  <div className="msg-text">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        code({ inline, className, children }) {
                          const match =
                            /language-(\w+)/.exec(className || "");
                          return !inline && match ? (
                            <SyntaxHighlighter
                              style={oneDark}
                              language={match[1]}
                            >
                              {String(children).replace(/\n$/, "")}
                            </SyntaxHighlighter>
                          ) : (
                            <code className={className}>{children}</code>
                          );
                        }
                      }}
                    >
                      {msg.content}
                    </ReactMarkdown>

                    {msg.role === "assistant" && (
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "flex-end",
                          marginTop: "8px"
                        }}
                      >
                        {copiedIndex === i ? (
                          <Check size={18} color="green" />
                        ) : (
                          <Copy
                            size={16}
                            style={{ cursor: "pointer", opacity: 0.6 }}
                            onClick={() => handleCopy(msg.content, i)}
                          />
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="chat-input-area">
              <div className="input-box-wrapper">
                <input
                  value={input}
                  placeholder="Message AI Assistant..."
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSend()}
                />
                <button onClick={handleSend} disabled={!input.trim()}>
                  <Send size={18} />
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
