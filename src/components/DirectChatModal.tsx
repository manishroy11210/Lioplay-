import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  MoreVertical,
  RotateCcw,
  Send,
  Trash2,
  Undo2,
  User,
} from 'lucide-react';
import {
  clearDirectConversation,
  deleteDirectMessage,
  recallDirectMessage,
  sendDirectMessage,
  subscribeToDirectMessages,
  type DirectMessageRecord,
} from '../lib/friendsService';
import type { UserAccount } from '../types';

const LION_LOGO = '/assets/aistudio/75249b58a19241f60e4f5ec4ad3b80c4_895d5d41.jpg';

interface DirectChatModalProps {
  currentUser: UserAccount;
  friend: {
    uid: string;
    displayName: string;
    photoURL?: string;
    shortId?: string;
  };
  liveRoomTitle?: string | null;
  onClose: () => void;
  onOpenProfile?: (target: { uid: string; displayName: string; photoURL?: string }) => void;
  onToast?: (msg: string) => void;
}

export function DirectChatModal({
  currentUser,
  friend,
  liveRoomTitle = null,
  onClose,
  onOpenProfile,
  onToast,
}: DirectChatModalProps) {
  const [messages, setMessages] = useState<DirectMessageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [activeMsgMenuId, setActiveMsgMenuId] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;

  // Subscribe to real-time direct messages
  useEffect(() => {
    setLoading(true);
    const unsub = subscribeToDirectMessages(
      currentUser.uid,
      friend.uid,
      (list) => {
        setMessages(list);
        setLoading(false);
      },
      () => {
        setLoading(false);
        onToastRef.current?.('Could not load messages. Please try again.');
      },
    );
    return unsub;
  }, [currentUser.uid, friend.uid]);

  // Scroll to bottom on new message
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length]);

  const handleSend = async () => {
    const text = inputText.trim();
    if (!text || sending) return;

    setSending(true);
    setInputText('');

    const optimisticMsg: DirectMessageRecord = {
      messageId: `local_${Date.now()}`,
      conversationId: '',
      fromUid: currentUser.uid,
      toUid: friend.uid,
      senderUid: currentUser.uid,
      senderName: currentUser.displayName,
      senderPhoto: currentUser.photoURL,
      text,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setMessages((prev) => [...prev, optimisticMsg]);

    try {
      await sendDirectMessage({
        senderUid: currentUser.uid,
        senderName: currentUser.displayName,
        senderPhoto: currentUser.photoURL,
        recipientUid: friend.uid,
        text,
      });
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.messageId !== optimisticMsg.messageId));
      setInputText(text);
      onToast?.(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setSending(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  const handleRecall = async (messageId: string) => {
    setActiveMsgMenuId(null);
    setActionBusy(true);
    try {
      const ok = await recallDirectMessage(messageId);
      if (ok) {
        onToast?.('Message recalled.');
      } else {
        onToast?.('Could not recall message.');
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleDelete = async (messageId: string, forEveryone = false) => {
    setActiveMsgMenuId(null);
    setActionBusy(true);
    try {
      const ok = await deleteDirectMessage(messageId, currentUser.uid, forEveryone);
      if (ok) {
        onToast?.(forEveryone ? 'Message deleted for everyone.' : 'Message deleted.');
      } else {
        onToast?.('Could not delete message.');
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleClearAll = async () => {
    setConfirmClearOpen(false);
    setMenuOpen(false);
    setActionBusy(true);
    try {
      const ok = await clearDirectConversation(currentUser.uid, friend.uid);
      if (ok) {
        setMessages([]);
        onToast?.('Chat cleared.');
      } else {
        onToast?.('Could not clear chat.');
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleCopy = (text: string) => {
    setActiveMsgMenuId(null);
    try {
      navigator.clipboard.writeText(text);
      onToast?.('Copied to clipboard.');
    } catch {
      onToast?.('Could not copy.');
    }
  };

  const formatTime = (ts: number) => {
    if (!ts) return '';
    return new Date(ts).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-md h-[100dvh] sm:h-[85vh] sm:max-h-[720px] bg-[#1A1218] border border-white/10 sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="h-16 px-4 bg-[#231821] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back"
              className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-[#E5B869] cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() =>
                onOpenProfile?.({
                  uid: friend.uid,
                  displayName: friend.displayName,
                  photoURL: friend.photoURL,
                })
              }
              className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
            >
              <img
                src={friend.photoURL || LION_LOGO}
                alt={friend.displayName}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover ring-2 ring-[#F5B731]/50 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#F7F5F0] truncate flex items-center gap-1.5">
                  <span>{friend.displayName}</span>
                  {liveRoomTitle && (
                    <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 animate-pulse" />
                  )}
                </p>
                <p className="text-[11px] truncate tabular-nums">
                  {liveRoomTitle ? (
                    <span className="text-emerald-400 font-medium">In room · {liveRoomTitle}</span>
                  ) : friend.shortId ? (
                    <span className="text-[#A9A4B2]">ID: {friend.shortId}</span>
                  ) : null}
                </p>
              </div>
            </button>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setMenuOpen((prev) => !prev);
                setConfirmClearOpen(false);
              }}
              aria-label="More options"
              className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-[#E5B869] cursor-pointer"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-11 w-48 rounded-2xl bg-[#281C26] border border-[#F5B731]/30 shadow-xl py-1.5 z-20 text-xs font-semibold text-[#F7F5F0] space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setConfirmClearOpen(false);
                    onOpenProfile?.({
                      uid: friend.uid,
                      displayName: friend.displayName,
                      photoURL: friend.photoURL,
                    });
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                >
                  <User className="w-4 h-4 text-[#60A5FA]" />
                  <span>View Profile</span>
                </button>
                {!confirmClearOpen ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClearOpen(true)}
                    disabled={actionBusy}
                    className="w-full px-3 py-2 text-left hover:bg-white/10 flex items-center gap-2 text-rose-400 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Clear Entire Chat</span>
                  </button>
                ) : (
                  <div className="px-2.5 py-2 border-t border-white/10 space-y-1.5">
                    <p className="text-[10px] text-rose-300 font-medium leading-tight">
                      Clear all messages with {friend.displayName}?
                    </p>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleClearAll}
                        disabled={actionBusy}
                        className="flex-1 py-1.5 rounded-lg bg-rose-500 text-white text-[11px] font-bold hover:bg-rose-600 cursor-pointer disabled:opacity-50"
                      >
                        Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearOpen(false)}
                        className="flex-1 py-1.5 rounded-lg bg-white/10 text-[#E5E7EB] text-[11px] font-semibold hover:bg-white/20 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Message Thread */}
        <div
          ref={scrollRef}
          onClick={() => setActiveMsgMenuId(null)}
          className="flex-1 p-4 overflow-y-auto space-y-3.5 bg-gradient-to-b from-[#170E15] to-[#120B10]"
        >
          {loading && messages.length === 0 ? (
            <div className="h-full flex items-center justify-center">
              <p className="text-xs font-semibold text-[#A9A4B2]">Loading messages...</p>
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-2.5">
              <span className="w-12 h-12 rounded-full bg-[#F5B731]/15 text-[#F5B731] flex items-center justify-center text-xl">
                💬
              </span>
              <p className="text-sm font-bold text-[#F7F5F0]">Say Hi to {friend.displayName}!</p>
              <p className="text-xs text-[#A9A4B2] max-w-xs leading-relaxed">
                Send a message, chat live, or send gifts. Tap any message to recall or delete.
              </p>
            </div>
          ) : (
            messages.map((m) => {
              const isMine = m.fromUid === currentUser.uid || m.senderUid === currentUser.uid;
              const isMenuVisible = activeMsgMenuId === m.messageId;

              return (
                <div
                  key={m.messageId}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'} relative group`}
                >
                  <div className="flex items-end gap-1.5 max-w-[85%]">
                    {!isMine && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenProfile?.({
                            uid: friend.uid,
                            displayName: friend.displayName,
                            photoURL: friend.photoURL,
                          });
                        }}
                        title={`View ${friend.displayName}'s profile`}
                        className="shrink-0 mb-1 rounded-full cursor-pointer hover:opacity-90 active:scale-95 transition-transform"
                      >
                        <img
                          src={friend.photoURL || LION_LOGO}
                          alt={friend.displayName}
                          referrerPolicy="no-referrer"
                          className="w-6 h-6 rounded-full object-cover ring-1 ring-white/20"
                        />
                      </button>
                    )}

                    <div className="relative">
                      {m.isRecalled ? (
                        <div className="px-3.5 py-2 rounded-2xl bg-white/5 border border-dashed border-white/15 text-xs italic text-[#A9A4B2] flex items-center gap-1.5">
                          <Undo2 className="w-3.5 h-3.5 text-[#F5B731]/75 shrink-0" />
                          <span>This message was recalled</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveMsgMenuId((prev) => (prev === m.messageId ? null : m.messageId));
                          }}
                          className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed text-left break-words cursor-pointer transition-transform active:scale-[0.98] ${
                            isMine
                              ? 'bg-gradient-to-r from-[#D97706] to-[#F59E0B] text-black font-medium rounded-br-xs shadow-md'
                              : 'bg-[#281C26] border border-white/10 text-[#F7F5F0] rounded-bl-xs shadow-md'
                          }`}
                        >
                          <p>{m.text}</p>
                          <span
                            className={`text-[9px] block text-right mt-1 tabular-nums ${
                              isMine ? 'text-black/60' : 'text-[#A9A4B2]'
                            }`}
                          >
                            {formatTime(m.createdAt)}
                          </span>
                        </button>
                      )}

                      {/* Popup Actions Menu for Single Message */}
                      {isMenuVisible && !m.isRecalled && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className={`absolute ${
                            isMine ? 'right-0' : 'left-0'
                          } -top-11 z-30 flex items-center gap-1 p-1 rounded-xl bg-[#281A25] border border-[#F5B731]/40 shadow-xl text-xs`}
                        >
                          {isMine && (
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => handleRecall(m.messageId)}
                              title="Recall / Unsend Message"
                              className="px-2.5 py-1 rounded-lg bg-[#F5B731]/20 hover:bg-[#F5B731]/30 text-[#FFE6A3] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Recall</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => handleDelete(m.messageId, false)}
                            title="Delete for Me"
                            className="px-2 py-1 rounded-lg hover:bg-white/10 text-white/80 hover:text-white flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                            <span>Delete</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleCopy(m.text)}
                            title="Copy text"
                            className="px-2 py-1 rounded-lg hover:bg-white/10 text-white/80 hover:text-white flex items-center gap-1 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5 text-sky-400" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Input Bar */}
        <div className="p-3 bg-[#231821] border-t border-white/10 flex items-center gap-2 shrink-0">
          <input
            ref={inputRef}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder={`Message ${friend.displayName}...`}
            maxLength={1000}
            className="flex-1 h-11 px-4 rounded-full bg-[#170E15] border border-white/10 text-sm text-[#F7F5F0] placeholder:text-[#A9A4B2] focus:outline-none focus:border-[#F5B731]/60"
          />

          <button
            type="button"
            disabled={!inputText.trim() || sending}
            onClick={handleSend}
            aria-label="Send message"
            className="w-11 h-11 rounded-full bg-gradient-to-r from-[#F5B731] to-[#E59819] text-[#140E07] flex items-center justify-center cursor-pointer shadow-md disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition-transform"
          >
            <Send className="w-4 h-4 ml-0.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
