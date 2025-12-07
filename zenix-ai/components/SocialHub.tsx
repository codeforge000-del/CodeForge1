import React, { useState, useEffect, useRef } from 'react';
import { 
  Phone, 
  MessageCircle, 
  X, 
  Plus, 
  Search, 
  UserPlus, 
  Settings, 
  ChevronRight, 
  Send, 
  Square, 
  Mic, 
  Volume2, 
  StopCircle,
  Loader2,
  Bot,
  MicOff,
  PhoneOff,
  Users,
  ArrowLeft,
  Clock,
  Video,
  MoreVertical,
  UserMinus,
  Paperclip,
  Check,
  Ban,
  AlertTriangle,
  Sparkles,
  LogOut
} from 'lucide-react';
import MarkdownRenderer from './MarkdownRenderer';

import { UserProfile, ChatSession, AppNotification } from '../types';
import {
  searchUsers,
  searchGroups,
  getChats,
  createDirectChat,
  createGroup,
  sendMessage,
  getUserById,
  joinOrRequestGroup,
  approveJoinRequest,
  rejectJoinRequest,
  addMemberToGroup,
  removeMemberFromGroup,
  leaveGroup,
  updateGroupSettings,
  toggleBlockUser,
  sendFriendRequest,
  acceptFriendRequest,
  removeFriend,
} from '../services/socialService';
import { analyzeSocialChat, fileToGenerativePart } from '../services/gemini';

interface SocialHubProps {
  currentUser: UserProfile;
}

// --------- NORMALIZATION HELPERS ----------

const normalizeChat = (raw: any): ChatSession => {
  const rawParticipants = raw.participants || [];
  const participantIds: string[] = Array.isArray(rawParticipants)
    ? rawParticipants
        .map((p: any) => {
          if (!p) return null;
          if (typeof p === 'string') return p;
          if (typeof p === 'object') return p.user_id || p.id || null;
          return null;
        })
        .filter(Boolean)
    : [];

  let messages = Array.isArray(raw.messages) ? raw.messages : [];

  // Normalize message structure - ensure user_id/senderid is mapped to senderId
  messages = messages.map((msg: any) => ({
    ...msg,
    senderId: msg.senderId || msg.senderid || msg.user_id, // Handle different cases
    timestamp: msg.timestamp ? new Date(msg.timestamp).getTime() : Date.now(),
  }));

  if ((!messages || messages.length === 0) && raw.latestMessage) {
    const lm = raw.latestMessage;
    messages = [
      {
        id: lm.id,
        chatId: lm.chat_id,
        senderId: lm.user_id,
        text: lm.text,
        type: lm.type || 'text',
        media: lm.media_url || null,
        fileName: lm.file_name || null,
        fileSize: lm.file_size || null,
        mimeType: lm.mime_type || null,
        timestamp: lm.timestamp ? new Date(lm.timestamp).getTime() : Date.now(),
      },
    ];
  }

  const rawAdmins = raw.admins || [];
  const adminIds: string[] =
    rawAdmins.length > 0
      ? rawAdmins
      : Array.isArray(rawParticipants)
      ? rawParticipants
          .filter((p: any) => p && (p.role === 'admin' || p.role === 'owner'))
          .map((p: any) => p.user_id || p.id)
      : [];

  return {
    ...raw,
    id: raw.id,
    type: raw.type || 'direct',
    privacy: raw.privacy || 'public',
    participants: participantIds,
    messages: messages || [],
    admins: adminIds,
    joinRequests: raw.joinRequests || [],
  };
};

export const SocialHub: React.FC<SocialHubProps> = ({ currentUser }) => {
  const [activeTab, setActiveTab] = useState<'chats' | 'search'>('chats');
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [selectedChat, setSelectedChat] = useState<ChatSession | null>(null);

  const [usersMap, setUsersMap] = useState<Record<string, UserProfile>>({});

  const [searchMode, setSearchMode] = useState<'people' | 'groups'>('people');
  const [searchQuery, setSearchQuery] = useState('');
  const [userSearchResults, setUserSearchResults] = useState<UserProfile[]>([]);
  const [groupSearchResults, setGroupSearchResults] = useState<ChatSession[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [requestSentMap, setRequestSentMap] = useState<Record<string, boolean>>(
    {},
  );

  const [showGroupModal, setShowGroupModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupPrivacy, setNewGroupPrivacy] =
    useState<'public' | 'private'>('public');
  const [groupMemberSearch, setGroupMemberSearch] = useState('');
  const [groupMemberResults, setGroupMemberResults] = useState<UserProfile[]>([]);
  const [selectedGroupMembers, setSelectedGroupMembers] = useState<UserProfile[]>(
    [],
  );

  const [showAiPanel, setShowAiPanel] = useState(false);
  const [showSettingsPanel, setShowSettingsPanel] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  const [inputMessage, setInputMessage] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [aiInput, setAiInput] = useState('');
  const [aiMessages, setAiMessages] = useState<{ role: 'user' | 'model'; text: string }[]>([
    {
      role: 'model',
      text: "Hi! I'm your chat assistant. I can see the images, PDFs, videos, and audio you share here. Talk to me using the mic!",
    },
  ]);
  const [aiLoading, setAiLoading] = useState(false);
  const [isAiRecording, setIsAiRecording] = useState(false);
  const aiScrollRef = useRef<HTMLDivElement>(null);
  const [speakingId, setSpeakingId] = useState<number | null>(null);

  const [editGroupName, setEditGroupName] = useState('');
  const [addMemberQuery, setAddMemberQuery] = useState('');
  const [addMemberResults, setAddMemberResults] = useState<UserProfile[]>([]);

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const prevChatsRef = useRef<ChatSession[]>([]);

  const [timeTick, setTimeTick] = useState(Date.now());

  const [activeCall, setActiveCall] = useState<{
    status: 'dialing' | 'connected' | 'ended';
    type: 'audio' | 'video';
    peer: UserProfile;
    localStream?: MediaStream;
    isMuted: boolean;
    isVideoOff: boolean;
    durationSec: number;
  } | null>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const callTimerRef = useRef<any>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Helper function to safely compare user IDs
  const isSameUser = (id1: any, id2: any) => {
    if (!id1 || !id2) return false;
    return String(id1).trim() === String(id2).trim();
  };

  // simple local user getter
  const getUser = (id: string) => {
    if (!id) return undefined;
    if (isSameUser(id, currentUser.id)) return currentUser;
    return usersMap[id];
  };

  // ---------- EFFECTS ----------

  useEffect(() => {
    (async () => {
      await refreshChats();
    })();

    const interval = setInterval(() => {
      refreshChats();
    }, 3000);

    const clockInterval = setInterval(() => setTimeTick(Date.now()), 60000);

    return () => {
      clearInterval(interval);
      clearInterval(clockInterval);
    };
  }, [currentUser.id]);

  useEffect(() => {
    if (activeCall?.status === 'connected') {
      callTimerRef.current = setInterval(() => {
        setActiveCall((prev) =>
          prev ? { ...prev, durationSec: prev.durationSec + 1 } : null,
        );
      }, 1000);
    } else {
      if (callTimerRef.current) clearInterval(callTimerRef.current);
    }
    return () => {
      if (callTimerRef.current) clearInterval(callTimerRef.current);
    };
  }, [activeCall?.status]);

  useEffect(() => {
    if (localVideoRef.current && activeCall?.localStream) {
      localVideoRef.current.srcObject = activeCall.localStream;
    }
  }, [activeCall?.localStream, activeCall?.status]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedChat?.messages]);

  useEffect(() => {
    if (aiScrollRef.current) {
      aiScrollRef.current.scrollTop = aiScrollRef.current.scrollHeight;
    }
  }, [aiMessages, showAiPanel]);

  useEffect(() => {
    if (selectedChat && showSettingsPanel) {
      setEditGroupName(selectedChat.name || '');
    }
  }, [selectedChat, showSettingsPanel]);

  // ---------- REFRESH CHATS (async, with user cache) ----------

  const refreshChats = async (): Promise<ChatSession[]> => {
    const userChatsRaw = (await getChats(currentUser.id)) || [];

    const normalized = (userChatsRaw as any[]).map(normalizeChat);

    const sortedChats = normalized.sort((a, b) => {
      const lastA =
        a.messages && a.messages.length > 0
          ? a.messages[a.messages.length - 1].timestamp
          : 0;
      const lastB =
        b.messages && b.messages.length > 0
          ? b.messages[b.messages.length - 1].timestamp
          : 0;
      return lastB - lastA;
    });

    // collect all ids we need
    const participantIds = new Set<string>();
    sortedChats.forEach((c) =>
      (c.participants || []).forEach((p) => participantIds.add(String(p))),
    );
    sortedChats.forEach((c) =>
      (c.messages || []).forEach((m: any) => {
        if (m.senderId) participantIds.add(String(m.senderId));
      }),
    );

    const missingIds = Array.from(participantIds).filter(
      (id) =>
        !usersMap[id] &&
        !isSameUser(id, currentUser.id) &&
        id !== 'system',
    );

    if (missingIds.length > 0) {
      const newUsers: Record<string, UserProfile> = {};
      await Promise.all(
        missingIds.map(async (id) => {
          try {
            const u = await getUserById(id);
            if (u) newUsers[id] = u;
          } catch {
            // ignore
          }
        }),
      );
      if (Object.keys(newUsers).length > 0) {
        setUsersMap((prev) => ({ ...prev, ...newUsers }));
      }
    }

    // notifications for new messages
    if (prevChatsRef.current.length > 0) {
      sortedChats.forEach((chat) => {
        const prevChat = prevChatsRef.current.find((c) => c.id === chat.id);
        if (prevChat) {
          const newMessages =
            (chat.messages?.length || 0) - (prevChat.messages?.length || 0);
          if (newMessages > 0) {
            const lastMsg = chat.messages![chat.messages!.length - 1];
            if (
              !isSameUser(lastMsg.senderId, currentUser.id) &&
              (!selectedChat || selectedChat.id !== chat.id)
            ) {
              const sender =
                getUser(String(lastMsg.senderId))?.displayName || 'Someone';
              addNotification({
                id: `notif_${Date.now()}`,
                title: `New message from ${sender}`,
                message: lastMsg.text || 'Sent an attachment',
                timestamp: Date.now(),
                type: 'message',
              });
            }
          }
        }
      });
    }

    prevChatsRef.current = sortedChats;
    setChats(sortedChats);

    if (selectedChat) {
      const updatedSelected = sortedChats.find((c) => c.id === selectedChat.id);
      if (updatedSelected) {
        if (
          (updatedSelected.messages?.length || 0) !==
            (selectedChat.messages?.length || 0) ||
          (updatedSelected.joinRequests?.length || 0) !==
            (selectedChat.joinRequests?.length || 0) ||
          (updatedSelected.participants?.length || 0) !==
            (selectedChat.participants?.length || 0)
        ) {
          setSelectedChat(updatedSelected);
        }
      }
    }

    return sortedChats;
  };

  const addNotification = (notif: AppNotification) => {
    setNotifications((prev) => [notif, ...prev]);
    setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== notif.id));
    }, 4000);
  };

  // ---------- SEARCH ----------

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    if (searchMode === 'people') {
      const results = await searchUsers(searchQuery);
      if (currentUser.role === 'student') {
        setUserSearchResults(results.filter((u) => u.role !== 'student'));
      } else {
        setUserSearchResults(results);
      }
    } else {
      const results = await searchGroups(searchQuery);
      setGroupSearchResults(results.map(normalizeChat));
    }
    setIsSearching(false);
  };

  const handleJoinGroup = async (group: ChatSession) => {
    const result = await joinOrRequestGroup(group.id, currentUser.id);
    if (result.status === 'joined' && result.chat) {
      const updated = await refreshChats();
      const full = updated.find((c) => c.id === result.chat!.id);
      if (full) setSelectedChat(full);
      setActiveTab('chats');
      setSearchQuery('');
      setGroupSearchResults([]);
    } else if (result.status === 'requested') {
      setRequestSentMap((prev) => ({ ...prev, [group.id]: true }));
    }
  };

  const startDirectChat = async (user: UserProfile) => {
    if (currentUser.role === 'student' && user.role === 'student') {
      alert(
        'Students cannot directly message other students. Please use a group or contact a teacher.',
      );
      return;
    }

    const minimalChat = await createDirectChat(currentUser.id, user.id);
    if (!minimalChat) {
      alert('Failed to create chat. Please try again.');
      return;
    }

    const updated = await refreshChats();
    const fullChat =
      updated.find((c) => c.id === minimalChat.id) || updated[0] || null;

    setSelectedChat(fullChat);
    setActiveTab('chats');
    setSearchQuery('');
    setUserSearchResults([]);
  };

  // ---------- MESSAGING ----------

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || !selectedChat) return;

    const peerId =
      selectedChat.type === 'direct'
        ? selectedChat.participants.find((p) => !isSameUser(p, currentUser.id))
        : null;

    if (peerId && currentUser.blockedUsers?.includes(peerId)) {
      alert('You have blocked this user. Unblock to send messages.');
      return;
    }

    const updatedChat = await sendMessage(
      selectedChat.id,
      currentUser.id,
      inputMessage,
    );

    if (updatedChat) {
      const normalized = normalizeChat(updatedChat);
      setSelectedChat(normalized);
      await refreshChats();
      setInputMessage('');
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0] && selectedChat) {
      const file = e.target.files[0];
      const supportedTypes = [
        'image/',
        'audio/',
        'video/',
        'application/pdf',
        'text/',
      ];
      const isSupported = supportedTypes.some((type) =>
        file.type.startsWith(type),
      );
      if (!isSupported) {
        alert(`File type not supported for AI analysis.`);
      }
      try {
        const attachment = await fileToGenerativePart(file);
        const base64Data = `data:${file.type};base64,${attachment.data}`;
        let msgType: 'image' | 'audio' | 'video' | 'file' = 'file';
        if (file.type.startsWith('image/')) msgType = 'image';
        else if (file.type.startsWith('audio/')) msgType = 'audio';
        else if (file.type.startsWith('video/')) msgType = 'video';

        const updatedChat = await sendMessage(
          selectedChat.id,
          currentUser.id,
          msgType === 'file' ? file.name : 'Media',
          msgType,
          base64Data,
          file.name,
          file.size,
          file.type,
        );
        if (updatedChat) {
          const normalized = normalizeChat(updatedChat);
          setSelectedChat(normalized);
          await refreshChats();
        }
      } catch (err) {
        alert('Error sending file.');
      }
    }
  };

  // ---------- CALL HANDLERS ----------

  const handleStartCall = async (type: 'audio' | 'video') => {
    if (!selectedChat || selectedChat.type === 'group') return;

    const otherId = selectedChat.participants.find((p) => !isSameUser(p, currentUser.id));
    let peer = otherId ? getUser(String(otherId)) : undefined;

    if (!peer && otherId) {
      try {
        peer = await getUserById(String(otherId));
        if (peer) {
          setUsersMap((prev) => ({ ...prev, [peer!.id]: peer! }));
        }
      } catch {
        // ignore
      }
    }

    if (!peer) return;

    if (currentUser.blockedUsers?.includes(peer.id)) {
      alert('You cannot call a blocked user.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: type === 'video',
      });
      setActiveCall({
        status: 'dialing',
        type,
        peer,
        localStream: stream,
        isMuted: false,
        isVideoOff: false,
        durationSec: 0,
      });
      setTimeout(() => {
        setActiveCall((prev) =>
          prev ? { ...prev, status: 'connected' } : null,
        );
      }, 2500);
    } catch (err) {
      alert('Could not access media devices.');
    }
  };

  const handleEndCall = async () => {
    if (!activeCall) return;
    activeCall.localStream?.getTracks().forEach((track) => track.stop());
    if (selectedChat) {
      const duration =
        activeCall.status === 'connected'
          ? `Duration: ${Math.floor(activeCall.durationSec / 60)}:${(
              activeCall.durationSec % 60
            )
              .toString()
              .padStart(2, '0')}`
          : 'Missed Call';
      await sendMessage(
        selectedChat.id,
        'system',
        `${activeCall.type === 'video' ? 'Video' : 'Voice'} Call ended. ${duration}`,
        'system',
      );
    }
    setActiveCall(null);
    await refreshChats();
  };

  const toggleMute = () => {
    if (activeCall?.localStream) {
      activeCall.localStream
        .getAudioTracks()
        .forEach((track) => {
          track.enabled = !track.enabled;
        });
      setActiveCall((prev) =>
        prev ? { ...prev, isMuted: !prev.isMuted } : null,
      );
    }
  };

  // ---------- RECORDING (CHAT & AI) ----------

  const startRecording = async (
    setRecState: (v: boolean) => void,
    onData: (data: Blob[]) => void,
  ) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };
      mediaRecorder.onstop = () => {
        onData(audioChunksRef.current);
        stream.getTracks().forEach((track) => track.stop());
      };
      mediaRecorder.start();
      setRecState(true);
    } catch (err) {
      alert('Could not access microphone.');
    }
  };

  const stopRecording = (setRecState: (v: boolean) => void) => {
    mediaRecorderRef.current?.stop();
    setRecState(false);
  };

  const toggleRecording = async () => {
    if (isRecording) {
      stopRecording(setIsRecording);
    } else {
      await startRecording(setIsRecording, (chunks) => {
        const audioBlob = new Blob(chunks, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
          const base64data = reader.result as string;
          if (selectedChat) {
            await sendMessage(
              selectedChat.id,
              currentUser.id,
              'Voice Message',
              'audio',
              base64data,
            );
            await refreshChats();
          }
        };
      });
    }
  };

  const toggleAiRecording = async () => {
    if (isAiRecording) {
      stopRecording(setIsAiRecording);
    } else {
      await startRecording(setIsAiRecording, (chunks) => {
        const audioBlob = new Blob(chunks, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = () => {
          const base64data = (reader.result as string).split(',')[1];
          handleAiSend({ mimeType: 'audio/webm', data: base64data });
        };
      });
    }
  };

  // ---------- GROUP CREATION / SETTINGS ----------

  const handleGroupMemberSearch = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const query = e.target.value;
    setGroupMemberSearch(query);
    if (query.length > 1) {
      const results = await searchUsers(query);
      setGroupMemberResults(
        results.filter(
          (r) => !selectedGroupMembers.find((m) => isSameUser(m.id, r.id)),
        ),
      );
    } else {
      setGroupMemberResults([]);
    }
  };

  const addGroupMemberSelection = (user: UserProfile) => {
    setSelectedGroupMembers([...selectedGroupMembers, user]);
    setGroupMemberSearch('');
    setGroupMemberResults([]);
  };

  const removeGroupMemberSelection = (userId: string) => {
    setSelectedGroupMembers(
      selectedGroupMembers.filter((m) => !isSameUser(m.id, userId)),
    );
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    const memberIds = selectedGroupMembers.map((u) => u.id);
    const group = await createGroup(
      currentUser.id,
      newGroupName,
      memberIds,
      newGroupPrivacy,
    );
    await refreshChats();
    setSelectedChat(group ? normalizeChat(group) : group);
    setShowGroupModal(false);
    setNewGroupName('');
    setNewGroupPrivacy('public');
    setSelectedGroupMembers([]);
  };

  const handleUpdateGroup = async () => {
    if (!selectedChat || !editGroupName.trim()) return;
    await updateGroupSettings(
      selectedChat.id,
      currentUser.id,
      editGroupName,
      selectedChat.privacy || 'public',
    );
    await refreshChats();
  };

  const handleKickMember = async (userId: string) => {
    if (!selectedChat) return;
    if (confirm('Remove this user from the group?')) {
      await removeMemberFromGroup(selectedChat.id, currentUser.id, userId);
      await refreshChats();
    }
  };

  const handleLeaveGroup = async () => {
    if (!selectedChat) return;
    if (confirm('Are you sure you want to leave this group?')) {
      await leaveGroup(selectedChat.id, currentUser.id);
      setSelectedChat(null);
      setShowSettingsPanel(false);
      await refreshChats();
    }
  };

  const handleApproveRequest = async (userId: string) => {
    if (!selectedChat) return;
    await approveJoinRequest(selectedChat.id, currentUser.id, userId);
    await refreshChats();
  };

  const handleRejectRequest = async (userId: string) => {
    if (!selectedChat) return;
    await rejectJoinRequest(selectedChat.id, currentUser.id, userId);
    await refreshChats();
  };

  const handleAddMemberSearch = async (val: string) => {
    setAddMemberQuery(val);
    if (val.length > 1) {
      const res = await searchUsers(val);
      setAddMemberResults(
        res.filter(
          (u) => !(selectedChat?.participants || []).some(p => isSameUser(p, u.id)),
        ),
      );
    } else {
      setAddMemberResults([]);
    }
  };

  const handleAddExistingMember = async (user: UserProfile) => {
    if (!selectedChat) return;
    await addMemberToGroup(selectedChat.id, currentUser.id, user.id);
    setAddMemberQuery('');
    setAddMemberResults([]);
    await refreshChats();
  };

  // ---------- AI PANEL ----------

  const speak = (text: string, id: number) => {
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.onend = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(u);
  };

  const handleAiSend = async (audioInput?: { mimeType: string; data: string }) => {
    if ((!aiInput.trim() && !audioInput) || !selectedChat) return;
    const userMsg = audioInput ? '🎤 Voice Query' : aiInput;
    if (!audioInput) setAiInput('');
    setAiMessages((prev) => [...prev, { role: 'user', text: userMsg }]);
    setAiLoading(true);
    try {
      const response = await analyzeSocialChat(
        selectedChat.messages,
        audioInput || userMsg,
      );
      setAiMessages((prev) => [
        ...prev,
        { role: 'model', text: response || "I couldn't analyze that." },
      ]);
    } catch (err) {
      setAiMessages((prev) => [
        ...prev,
        {
          role: 'model',
          text: 'Sorry, I encountered an error analyzing the chat.',
        },
      ]);
    } finally {
      setAiLoading(false);
    }
  };

  // ---------- FRIENDSHIP & BLOCKING ----------

  const handleToggleBlock = async (targetId: string) => {
    await toggleBlockUser(currentUser.id, targetId);
    await refreshChats();
    setShowUserMenu(false);
  };

  const handleFriendAction = async (
    targetId: string,
    action: 'add' | 'remove' | 'accept',
  ) => {
    if (action === 'add') {
      await sendFriendRequest(currentUser.id, targetId);
      alert('Friend request sent!');
    } else if (action === 'remove') {
      if (confirm('Remove this friend?')) {
        await removeFriend(currentUser.id, targetId);
      }
    } else if (action === 'accept') {
      await acceptFriendRequest(currentUser.id, targetId);
    }
    await refreshChats();
    setShowUserMenu(false);
  };

  // ---------- CHAT INFO HELPERS ----------

  const getChatInfo = (chat: ChatSession) => {
    const participants = chat.participants || [];

    if (chat.type === 'group') {
      return {
        id: chat.id,
        name: chat.name || 'Unnamed Group',
        avatar: 'bg-indigo-500',
        isGroup: true,
        location: chat.privacy === 'public' ? 'Public Group' : 'Private Group',
        timezone: currentUser.timezone,
        status: 'online',
        memberCount: participants.length,
        isAdmin: (chat.admins || []).some(adminId => isSameUser(adminId, currentUser.id)),
        peerId: null as string | null,
      };
    }

    const otherId =
      participants.find((p) => !isSameUser(p, currentUser.id)) || '';
    const user = otherId ? getUser(String(otherId)) : undefined;

    return {
      id: chat.id,
      name: user?.displayName || 'Unknown',
      avatar: user?.avatar || 'bg-slate-400',
      username: user?.username,
      isGroup: false,
      location: user?.country || 'Unknown',
      timezone: user?.timezone || 'UTC',
      status: user?.status || 'offline',
      memberCount: 2,
      isAdmin: false,
      peerId: otherId || null,
    };
  };

  const getPeerTime = (timezone: string) => {
    try {
      return new Date(timeTick).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: timezone,
      });
    } catch {
      return '';
    }
  };

  const formatTime = (timestamp: number) => {
    try {
      return new Date(timestamp).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return new Date(timestamp).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  };

  const chatInfo = selectedChat ? getChatInfo(selectedChat) : null;
  const isPeerBlocked = chatInfo?.peerId
    ? currentUser.blockedUsers?.includes(chatInfo.peerId)
    : false;
  const isPeerFriend = chatInfo?.peerId
    ? currentUser.friends?.includes(chatInfo.peerId)
    : false;
  const hasReceivedRequest = chatInfo?.peerId
    ? currentUser.friendRequests?.includes(chatInfo.peerId)
    : false;

  // index of last AI model message
  const lastAiIndex = (() => {
    for (let i = aiMessages.length - 1; i >= 0; i--) {
      if (aiMessages[i].role === 'model') return i;
    }
    return -1;
  })();

  // ---------- RENDER ----------

  return (
    <div className="flex h-full bg-slate-900 rounded-2xl shadow-sm border border-slate-800 overflow-hidden relative">
      {/* Notifications */}
      <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2">
        {notifications.map((n) => (
          <div
            key={n.id}
            className="bg-slate-800 border border-slate-700 shadow-xl rounded-lg p-3 w-72 animate-in slide-in-from-right-10 flex items-start gap-3"
          >
            <div className="bg-indigo-900/50 p-2 rounded-full text-indigo-400">
              {n.type === 'call' ? <Phone size={16} /> : <MessageCircle size={16} />}
            </div>
            <div className="flex-1">
              <h4 className="font-bold text-sm text-slate-200">{n.title}</h4>
              <p className="text-xs text-slate-400 line-clamp-2">{n.message}</p>
            </div>
            <button
              onClick={() =>
                setNotifications((prev) => prev.filter((x) => x.id !== n.id))
              }
              className="text-slate-500 hover:text-slate-300"
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>

      {/* Call overlay */}
      {activeCall && (
        <div className="absolute inset-0 z-[60] bg-slate-950 flex flex-col items-center justify-center text-white">
          <div className="absolute inset-0 bg-slate-900 flex items-center justify-center overflow-hidden">
            {activeCall.type === 'video' ? (
              activeCall.status === 'connected' ? (
                <div className="w-full h-full relative">
                  <img
                    src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${activeCall.peer.username}`}
                    alt="Remote"
                    className="w-full h-full object-cover opacity-50 blur-sm"
                  />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <p>Remote Video</p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-4 animate-pulse">
                  <div
                    className={`w-32 h-32 rounded-full ${activeCall.peer.avatar} flex items-center justify-center text-4xl font-bold border-4 border-white/20`}
                  >
                    {activeCall.peer.displayName[0]}
                  </div>
                  <h2 className="text-2xl font-bold">
                    Calling {activeCall.peer.displayName}...
                  </h2>
                </div>
              )
            ) : (
              <div className="flex flex-col items-center gap-6">
                <div
                  className={`w-40 h-40 rounded-full ${activeCall.peer.avatar} flex items-center justify-center text-5xl font-bold border-4 border-white/10 shadow-2xl`}
                >
                  {activeCall.peer.displayName[0]}
                </div>
                <div className="text-center">
                  <h2 className="text-3xl font-bold mb-2">
                    {activeCall.peer.displayName}
                  </h2>
                </div>
              </div>
            )}
          </div>
          <div className="absolute bottom-10 left-0 right-0 flex justify-center gap-6">
            <button
              onClick={toggleMute}
              className={`p-4 rounded-full ${
                activeCall.isMuted ? 'bg-white text-slate-900' : 'bg-white/10'
              }`}
            >
              {activeCall.isMuted ? <MicOff size={24} /> : <Mic size={24} />}
            </button>
            <button
              onClick={handleEndCall}
              className="p-4 rounded-full bg-red-600 hover:bg-red-700 shadow-lg"
            >
              <PhoneOff size={28} />
            </button>
          </div>
        </div>
      )}

      {/* LEFT SIDEBAR */}
      <div
        className={`w-full md:w-80 border-r border-slate-800 flex flex-col bg-slate-900 ${
          selectedChat ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="p-4 border-b border-slate-800 bg-slate-900">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-lg text-slate-200">Study Groups</h2>
            {currentUser.role === 'teacher' && (
              <button
                onClick={() => setShowGroupModal(true)}
                className="p-2 hover:bg-slate-800 rounded-full text-indigo-400 transition-colors shadow-sm"
              >
                <Plus size={20} />
              </button>
            )}
          </div>
          <div className="flex bg-slate-800 p-1 rounded-lg mb-2">
            <button
              onClick={() => setActiveTab('chats')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md ${
                activeTab === 'chats'
                  ? 'bg-slate-700 text-indigo-400'
                  : 'text-slate-500'
              }`}
            >
              Chats
            </button>
            <button
              onClick={() => setActiveTab('search')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md ${
                activeTab === 'search'
                  ? 'bg-slate-700 text-indigo-400'
                  : 'text-slate-500'
              }`}
            >
              Search
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {activeTab === 'search' ? (
            <div className="p-4">
              <div className="flex gap-4 mb-4 text-sm font-medium text-slate-500">
                <button
                  onClick={() => {
                    setSearchMode('people');
                    setUserSearchResults([]);
                  }}
                  className={`pb-1 border-b-2 ${
                    searchMode === 'people'
                      ? 'text-indigo-400 border-indigo-400'
                      : 'border-transparent'
                  }`}
                >
                  People
                </button>
                <button
                  onClick={() => {
                    setSearchMode('groups');
                    setGroupSearchResults([]);
                  }}
                  className={`pb-1 border-b-2 ${
                    searchMode === 'groups'
                      ? 'text-indigo-400 border-indigo-400'
                      : 'border-transparent'
                  }`}
                >
                  Groups
                </button>
              </div>
              <form onSubmit={handleSearch} className="mb-4">
                <div className="relative">
                  <input
                    className="w-full pl-9 pr-4 py-2 bg-slate-800 rounded-lg text-sm text-slate-200"
                    placeholder="Search..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  <Search
                    size={16}
                    className="absolute left-3 top-2.5 text-slate-500"
                  />
                </div>
              </form>
              <div className="space-y-2">
                {searchMode === 'people'
                  ? userSearchResults.map((user) => (
                      <div
                        key={user.id}
                        className="flex items-center gap-3 p-3 bg-slate-800 rounded-xl"
                      >
                        <div
                          className={`w-10 h-10 rounded-full ${user.avatar} flex items-center justify-center text-white font-bold`}
                        >
                          {user.displayName[0]}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-slate-200 text-sm truncate">
                            {user.displayName}
                          </h4>
                          <p className="text-xs text-slate-500 capitalize">
                            {user.role}
                          </p>
                        </div>
                        <button
                          onClick={() => startDirectChat(user)}
                          className="p-2 text-indigo-400 hover:bg-indigo-900/30 rounded-full"
                        >
                          <MessageCircle size={18} />
                        </button>
                      </div>
                    ))
                  : groupSearchResults.map((group) => (
                      <div
                        key={group.id}
                        className="flex items-center gap-3 p-3 bg-slate-800 rounded-xl"
                      >
                        <div className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center text-white font-bold">
                          <Users size={18} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-slate-200 text-sm truncate">
                            {group.name}
                          </h4>
                        </div>
                        <button
                          onClick={() => handleJoinGroup(group)}
                          className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold"
                        >
                          {requestSentMap[group.id] ? 'Requested' : 'Join'}
                        </button>
                      </div>
                    ))}
              </div>
            </div>
          ) : (
            <div className="p-2 space-y-1">
              {chats.length === 0 ? (
                <div className="text-center p-8 text-slate-500">
                  <p className="text-sm">No chats yet.</p>
                </div>
              ) : (
                chats.map((chat) => {
                  const info = getChatInfo(chat);
                  const lastMsg =
                    chat.messages && chat.messages.length > 0
                      ? chat.messages[chat.messages.length - 1]
                      : null;
                  return (
                    <button
                      key={chat.id}
                      onClick={() => setSelectedChat(chat)}
                      className={`w-full flex items-center gap-3 p-3 rounded-xl text-left ${
                        selectedChat?.id === chat.id
                          ? 'bg-indigo-900/20 border border-indigo-500/30'
                          : 'hover:bg-slate-800'
                      }`}
                    >
                      <div
                        className={`w-12 h-12 rounded-full ${info.avatar} flex items-center justify-center text-white font-bold text-lg`}
                      >
                        {info.isGroup ? <Users size={20} /> : info.name[0]}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-center mb-0.5">
                          <h4 className="font-semibold text-slate-200 text-sm truncate">
                            {info.name}
                          </h4>
                          {lastMsg && (
                            <span className="text-[10px] text-slate-500">
                              {formatTime(lastMsg.timestamp)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 truncate">
                          {lastMsg ? lastMsg.text : 'Start chatting...'}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>

      {/* MAIN CHAT AREA */}
      {selectedChat && chatInfo ? (
        <div
          className={`flex-1 flex flex-col h-full bg-slate-950/50 ${
            selectedChat ? 'flex' : 'hidden md:flex'
          } relative`}
        >
          {/* Header */}
          <div className="p-4 bg-slate-900 border-b border-slate-800 flex items-center gap-3 shadow-sm z-10 shrink-0">
            <button
              onClick={() => setSelectedChat(null)}
              className="md:hidden p-2 -ml-2 text-slate-400"
            >
              <ArrowLeft size={24} />
            </button>
            <div
              className={`w-10 h-10 rounded-full ${chatInfo.avatar} flex items-center justify-center text-white font-bold`}
            >
              {chatInfo.isGroup ? <Users size={18} /> : chatInfo.name[0]}
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-slate-200 truncate">
                {chatInfo.name}
              </h3>
              {!chatInfo.isGroup ? (
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="flex items-center gap-1 bg-indigo-900/30 text-indigo-300 text-xs px-1.5 py-0.5 rounded border border-indigo-500/20">
                    <Clock size={10} />
                    {getPeerTime(chatInfo.timezone)}
                  </span>
                  <span className="text-xs text-slate-500 truncate">
                    • {chatInfo.location}
                  </span>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  {chatInfo.memberCount} members • {chatInfo.location}
                </p>
              )}
            </div>

            <div className="ml-auto flex gap-1 items-center relative">
              {!chatInfo.isGroup && (
                <>
                  <button
                    onClick={() => handleStartCall('audio')}
                    className="p-2 text-slate-400 hover:text-indigo-400"
                  >
                    <Phone size={20} />
                  </button>
                  <button
                    onClick={() => handleStartCall('video')}
                    className="p-2 text-slate-400 hover:text-indigo-400"
                  >
                    <Video size={20} />
                  </button>

                  <button
                    onClick={() => setShowUserMenu(!showUserMenu)}
                    className="p-2 text-slate-400 hover:text-indigo-400"
                  >
                    <MoreVertical size={20} />
                  </button>

                  {showUserMenu && chatInfo.peerId && (
                    <div className="absolute top-10 right-0 w-48 bg-slate-800 border border-slate-700 rounded-xl shadow-xl z-50 overflow-hidden">
                      <div className="p-1">
                        {hasReceivedRequest ? (
                          <button
                            onClick={() =>
                              handleFriendAction(chatInfo.peerId!, 'accept')
                            }
                            className="w-full text-left px-4 py-2 text-sm text-green-400 hover:bg-slate-700 flex items-center gap-2"
                          >
                            <UserPlus size={16} /> Accept Request
                          </button>
                        ) : isPeerFriend ? (
                          <button
                            onClick={() =>
                              handleFriendAction(chatInfo.peerId!, 'remove')
                            }
                            className="w-full text-left px-4 py-2 text-sm text-red-400 hover:bg-slate-700 flex items-center gap-2"
                          >
                            <UserMinus size={16} /> Remove Friend
                          </button>
                        ) : (
                          <button
                            onClick={() =>
                              handleFriendAction(chatInfo.peerId!, 'add')
                            }
                            className="w-full text-left px-4 py-2 text-sm text-slate-300 hover:bg-slate-700 flex items-center gap-2"
                          >
                            <UserPlus size={16} /> Add Friend
                          </button>
                        )}

                        <div className="h-px bg-slate-700 my-1" />

                        <button
                          onClick={() => handleToggleBlock(chatInfo.peerId!)}
                          className={`w-full text-left px-4 py-2 text-sm hover:bg-slate-700 flex items-center gap-2 ${
                            isPeerBlocked ? 'text-slate-300' : 'text-red-400'
                          }`}
                        >
                          {isPeerBlocked ? (
                            <>
                              <Check size={16} /> Unblock User
                            </>
                          ) : (
                            <>
                              <Ban size={16} /> Block User
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
              {chatInfo.isGroup && (
                <button
                  onClick={() => {
                    setShowSettingsPanel(!showSettingsPanel);
                    setShowAiPanel(false);
                  }}
                  className="p-2 text-slate-400 hover:text-indigo-400"
                >
                  <Settings size={20} />
                </button>
              )}
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-950">
            {selectedChat.messages.map((msg) => {
              // FIXED: Properly identify user messages excluding system messages
              const isMe = msg.senderId !== 'system' && String(msg.senderId) === String(currentUser.id);
              const sender = getUser(String(msg.senderId));

              if (msg.senderId === 'system') {
                const isWarning = msg.text?.includes('Safety Alert');
                return (
                  <div key={msg.id} className="flex justify-center my-4 px-4">
                    <div
                      className={`text-[11px] px-3 py-2 rounded-lg flex items-center gap-2 max-w-sm text-center ${
                        isWarning
                          ? 'bg-red-900/20 text-red-400 border border-red-500/20'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {isWarning && (
                        <AlertTriangle size={14} className="shrink-0" />
                      )}
                      {msg.text}
                    </div>
                  </div>
                );
              }

              if (
                chatInfo.isGroup &&
                !isMe &&
                sender &&
                currentUser.blockedUsers?.includes(sender.id)
              ) {
                return (
                  <div
                    key={msg.id}
                    className="flex flex-col items-start opacity-50"
                  >
                    <span className="text-[10px] text-slate-600 italic">
                      Blocked message from {sender.displayName}
                    </span>
                  </div>
                );
              }

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    isMe ? 'items-end' : 'items-start'
                  }`}
                >
                  {!isMe && chatInfo.isGroup && (
                    <span className="text-[10px] text-slate-500 ml-2 mb-0.5">
                      {sender?.displayName}
                    </span>
                  )}
                  <div
                    className={`max-w-[85%] px-4 py-2 rounded-2xl text-sm ${
                      isMe
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-800 text-slate-200'
                    }`}
                  >
                    {msg.type === 'audio' && msg.media ? (
                      <audio
                        src={msg.media}
                        controls
                        className="h-8 w-48 max-w-full"
                      />
                    ) : (
                      <MarkdownRenderer
                        content={msg.text || ''}
                        className="whitespace-pre-wrap break-words"
                      />
                    )}
                    <div className="text-[9px] mt-1 text-right opacity-70">
                      {formatTime(msg.timestamp)}
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="p-3 md:p-4 bg-slate-900 border-t border-slate-800">
            {isPeerBlocked ? (
              <div className="flex items-center justify-center p-3 bg-red-900/10 border border-red-500/20 rounded-xl text-red-400 text-sm gap-2">
                <Ban size={16} /> You have blocked this user. Unblock to send
                messages.
              </div>
            ) : (
              <div className="flex gap-2 items-center">
                <button
                  onClick={toggleRecording}
                  className={`p-2 rounded-xl transition-all ${
                    isRecording
                      ? 'bg-red-500 text-white animate-pulse'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {isRecording ? <Square size={20} /> : <Mic size={20} />}
                </button>
                <input
                  type="file"
                  className="hidden"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2 bg-slate-800 text-slate-400 rounded-xl"
                >
                  <Paperclip size={20} />
                </button>
                <form
                  onSubmit={handleSendMessage}
                  className="flex-1 flex gap-2"
                >
                  <input
                    className="flex-1 px-4 h-10 bg-slate-800 rounded-xl text-sm text-white"
                    placeholder={isRecording ? 'Recording...' : `Message...`}
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    disabled={isRecording}
                  />
                  <button
                    type="submit"
                    disabled={!inputMessage.trim() || isRecording}
                    className="p-2 bg-indigo-600 text-white rounded-xl disabled:opacity-50"
                  >
                    <Send size={20} />
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* AI Button */}
          <button
            onClick={() => {
              setShowAiPanel(!showAiPanel);
              setShowSettingsPanel(false);
            }}
          >
            <div className="absolute bottom-20 right-6 w-12 h-12 bg-gradient-to-tr from-purple-600 to-indigo-600 text-white rounded-full shadow-lg flex items-center justify-center z-20">
              <Sparkles size={20} />
            </div>
          </button>
        </div>
      ) : (
        <div className="hidden md:flex flex-1 flex-col items-center justify-center text-slate-600 bg-slate-950">
          <MessageCircle size={64} className="mb-4 opacity-20" />
          <p>Select a chat to start messaging</p>
        </div>
      )}

      {/* AI PANEL */}
      {selectedChat && (
        <div
          className={`absolute top-0 right-0 h-full w-full md:w-80 bg-slate-900 border-l border-slate-800 shadow-2xl transform transition-transform duration-300 z-30 flex flex-col ${
            showAiPanel ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          <div className="p-4 bg-purple-900/20 border-b border-purple-900/30 flex items-center justify-between">
            <div className="flex items-center gap-2 text-purple-400 font-bold">
              <Bot size={20} />
              <h3>Chat Assistant</h3>
            </div>
            <button
              onClick={() => setShowAiPanel(false)}
              className="p-1 rounded-full text-purple-400"
            >
              <ChevronRight size={20} />
            </button>
          </div>
          <div
            className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-950/50"
            ref={aiScrollRef}
          >
            {aiMessages.map((m, idx) => {
              const isLastAi = m.role === 'model' && idx === lastAiIndex;

              return (
                <div
                  key={idx}
                  className={`flex ${
                    m.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div
                    className={`relative p-3 rounded-xl text-sm max-w-[90%] ${
                      m.role === 'user'
                        ? 'bg-purple-600 text-white'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {m.role === 'model' ? (
                      <MarkdownRenderer
                        content={m.text}
                        className="whitespace-pre-wrap break-words"
                      />
                    ) : (
                      <MarkdownRenderer
                        content={m.text}
                        className="whitespace-pre-wrap break-words"
                      />
                    )}

                    {m.role === 'model' && (
                      <button
                        onClick={() => speak(m.text, idx)}
                        className="absolute -right-7 bottom-1 p-1 rounded-full text-slate-500 hover:text-indigo-400"
                      >
                        {speakingId === idx ? (
                          <StopCircle size={16} />
                        ) : (
                          <Volume2 size={16} />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {aiLoading && (
              <div className="text-xs text-slate-500">Thinking...</div>
            )}
          </div>
          <div className="p-3 border-t border-slate-800 bg-slate-900">
            <div className="flex gap-2">
              <button
                onClick={toggleAiRecording}
                className={`p-2 rounded-lg ${
                  isAiRecording
                    ? 'bg-red-500 text-white animate-pulse'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {isAiRecording ? <Square size={16} /> : <Mic size={16} />}
              </button>
              <input
                value={aiInput}
                onChange={(e) => setAiInput(e.target.value)}
                placeholder="Ask..."
                className="flex-1 text-sm bg-slate-800 rounded-lg px-3 py-2 text-white"
                onKeyDown={(e) => e.key === 'Enter' && handleAiSend()}
                disabled={isAiRecording}
              />
              <button
                onClick={() => handleAiSend()}
                disabled={(!aiInput.trim() && !isAiRecording) || aiLoading}
                className="p-2 bg-purple-600 text-white rounded-lg disabled:opacity-50"
              >
                <Send size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GROUP SETTINGS PANEL */}
      {selectedChat && chatInfo?.isGroup && (
        <div
          className={`absolute top-0 right-0 h-full w-full md:w-80 bg-slate-900 border-l border-slate-800 shadow-2xl transform transition-transform duration-300 z-30 flex flex-col ${
            showSettingsPanel ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          <div className="p-4 bg-slate-800 border-b border-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-2 text-slate-200 font-bold">
              <Settings size={20} />
              <h3>Group Settings</h3>
            </div>
            <button
              onClick={() => setShowSettingsPanel(false)}
              className="p-1 rounded-full text-slate-400"
            >
              <ChevronRight size={20} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            <div>
              <label className="text-xs font-semibold text-slate-500 mb-1 block">
                Group Name
              </label>
              <div className="flex gap-2">
                <input
                  value={editGroupName}
                  onChange={(e) => setEditGroupName(e.target.value)}
                  disabled={!chatInfo.isAdmin}
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                />
                {chatInfo.isAdmin && (
                  <button
                    onClick={handleUpdateGroup}
                    className="bg-indigo-600 text-white px-3 py-2 rounded-lg text-xs font-medium"
                  >
                    Save
                  </button>
                )}
              </div>
            </div>

            {(selectedChat.privacy === 'public' || chatInfo.isAdmin) && (
              <div>
                <label className="text-xs font-semibold text-slate-500 mb-2 block flex items-center gap-2">
                  <UserPlus size={12} /> Add Member
                </label>
                <div className="relative">
                  <input
                    placeholder="Search users..."
                    value={addMemberQuery}
                    onChange={(e) => handleAddMemberSearch(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                  />
                  {addMemberResults.length > 0 && (
                    <div className="absolute top-full left-0 w-full bg-slate-800 border border-slate-700 rounded-lg shadow-lg mt-1 max-h-40 overflow-y-auto z-10">
                      {addMemberResults.map((u) => (
                        <button
                          key={u.id}
                          onClick={() => handleAddExistingMember(u)}
                          className="w-full text-left p-2 hover:bg-slate-700 text-sm flex items-center gap-2 text-slate-300"
                        >
                          <div
                            className={`w-5 h-5 rounded-full ${u.avatar} text-white flex items-center justify-center text-[10px]`}
                          >
                            {u.displayName[0]}
                          </div>
                          {u.displayName}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-slate-500 mb-2 block">
                Members ({selectedChat.participants.length})
              </label>
              <div className="space-y-2">
                {selectedChat.participants.map((userId) => {
                  const user = getUser(String(userId));
                  if (!user) return null;
                  return (
                    <div
                      key={userId}
                      className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-800"
                    >
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-8 h-8 rounded-full ${user.avatar} text-white flex items-center justify-center text-xs`}
                        >
                          {user.displayName[0]}
                        </div>
                        <p className="text-sm font-medium text-slate-300">
                          {user.displayName}
                        </p>
                      </div>
                      {chatInfo.isAdmin &&
                        !isSameUser(userId, currentUser.id) && (
                          <button
                            onClick={() => handleKickMember(String(userId))}
                            className="text-xs text-red-500"
                          >
                            Remove
                          </button>
                        )}
                    </div>
                  );
                })}
              </div>
            </div>

            {chatInfo.isAdmin &&
              selectedChat.joinRequests &&
              selectedChat.joinRequests.length > 0 && (
                <div>
                  <label className="text-xs font-semibold text-slate-500 mb-2 block">
                    Join Requests
                  </label>
                  <div className="space-y-2">
                    {selectedChat.joinRequests.map((userId) => {
                      const user = getUser(String(userId));
                      if (!user) return null;
                      return (
                        <div
                          key={userId}
                          className="flex items-center justify-between p-2 rounded-lg bg-slate-800"
                        >
                          <div className="flex items-center gap-2">
                            <div
                              className={`w-8 h-8 rounded-full ${user.avatar} text-white flex items-center justify-center text-xs`}
                            >
                              {user.displayName[0]}
                            </div>
                            <p className="text-sm font-medium text-slate-300">
                              {user.displayName}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={() =>
                                handleApproveRequest(String(userId))
                              }
                              className="text-xs text-green-400 hover:underline"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() =>
                                handleRejectRequest(String(userId))
                              }
                              className="text-xs text-red-400 hover:underline"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

            <div className="pt-4 border-t border-slate-800">
              <button
                onClick={handleLeaveGroup}
                className="w-full py-2 flex items-center justify-center gap-2 text-red-400 bg-red-900/20 rounded-lg text-sm font-medium"
              >
                <LogOut size={16} /> Leave Group
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE GROUP MODAL */}
      {showGroupModal && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-xl text-white">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold">Create Group</h3>
              <button onClick={() => setShowGroupModal(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCreateGroup}>
              <div className="mb-4">
                <label className="text-xs font-semibold text-slate-500 block mb-1">
                  Name
                </label>
                <input
                  className="w-full bg-slate-800 p-2 rounded-lg text-sm"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                />
              </div>
              <div className="mb-4">
                <label className="text-xs font-semibold text-slate-500 block mb-1">
                  Add Members
                </label>
                <input
                  className="w-full bg-slate-800 p-2 rounded-lg text-sm"
                  placeholder="Search..."
                  value={groupMemberSearch}
                  onChange={handleGroupMemberSearch}
                />
                {groupMemberResults.length > 0 && (
                  <div className="bg-slate-800 mt-1 max-h-32 overflow-y-auto">
                    {groupMemberResults.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => addGroupMemberSelection(u)}
                        className="w-full text-left p-2 hover:bg-slate-700 text-sm"
                      >
                        {u.displayName}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="mb-6 flex flex-wrap gap-2">
                {selectedGroupMembers.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center gap-1 bg-indigo-900 px-2 py-1 rounded-full text-xs"
                  >
                    <span>{m.displayName}</span>
                    <button
                      type="button"
                      onClick={() => removeGroupMemberSelection(m.id)}
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowGroupModal(false)}
                  className="px-4 py-2 text-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newGroupName.trim()}
                  className="px-4 py-2 bg-indigo-600 rounded-lg disabled:opacity-50"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};