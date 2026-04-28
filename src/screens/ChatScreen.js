import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform, Dimensions } from 'react-native';
import { ArrowLeft, Send, MapPin, Phone, MoreVertical } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../api/apiClient';

import { socketService } from '../services/socketService';

const { width } = Dimensions.get('window');

export default function ChatScreen({ route, navigation }) {
  const { recipient } = route.params;
  const { user } = useAuth();
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([]);
  const scrollViewRef = useRef();

  // WebSocket Connection & History
  useEffect(() => {
    if (!user?.id) return;

    const conversationId = route.params.conversationId || route.params.ride?.id;

    socketService.connect(user.id, () => {
      // Écouter les nouveaux messages reçus
      socketService.subscribe('/user/queue/messages', (msg) => {
        setMessages(prev => {
          // Éviter les doublons (si le message a déjà été ajouté localement)
          if (msg.id && prev.some(m => m.id === msg.id)) return prev;

          return [...prev, {
            id: msg.id || Date.now().toString(),
            text: msg.content || msg.text,
            senderId: msg.senderId,
            timestamp: new Date(msg.createdAt || Date.now()),
          }];
        });
      });

      // Écouter la confirmation d'envoi
      socketService.subscribe('/user/queue/messages/sent', (msg) => {
        console.log('Message envoyé avec succès:', msg);
      });
    });

    // Charger l'historique via l'ID du trajet (conversationId)
    const fetchHistory = async () => {
      try {
        const conversationId = route.params.conversationId || route.params.ride?.id;
        if (!conversationId) return;

        const response = await apiClient.get(`/api/messages/conversation/${conversationId}`);
        console.log('=== Historique brut de l API ===');
        response.data.forEach(m => {
          console.log({
            id: m.id,
            senderId: m.senderId,
            content: m.content,
            isMe: m.senderId?.toString().toLowerCase() === user?.id?.toString().toLowerCase(),
          });
        });
        console.log('userId :', user?.id);
        setMessages(response.data.map(m => ({
          id: m.id,
          text: m.content,
          senderId: m.senderId,
          timestamp: new Date(m.createdAt)
        })));
      } catch (e) {
        console.log('Failed to fetch history:', e.message);
      }
    };
    fetchHistory();

    return () => socketService.disconnect();
  }, [user]);

  const handleSend = () => {
    if (!message.trim()) return;

    const conversationId = route.params.conversationId || route.params.ride?.id;

    const msgPayload = {
      conversationId: conversationId,
      receiverId: recipient.id,
      content: message,
    };

    // Envoyer via WebSocket
    socketService.send('/app/chat', msgPayload);

    // Ajouter localement pour l'UI immédiate
    const localMsg = {
      id: Date.now().toString(),
      text: message,
      senderId: user.id,
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, localMsg]);
    setMessage('');
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-dark"
    >
      {/* Custom Header */}
      <View className="bg-dark-lighter pt-12 pb-4 px-6 border-b border-white/5 shadow-lg">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center">
            <TouchableOpacity onPress={() => navigation.goBack()} className="mr-4">
              <ArrowLeft size={24} color="white" />
            </TouchableOpacity>
            <View className="w-10 h-10 bg-primary-500 rounded-full items-center justify-center mr-3">
              <Text className="text-white font-bold">{recipient.name.charAt(0)}</Text>
            </View>
            <View>
              <Text className="text-white font-bold text-lg">{recipient.name}</Text>
              <View className="flex-row items-center">
                <View className="w-2 h-2 bg-emerald-500 rounded-full mr-2" />
                <Text className="text-emerald-500 text-[10px] font-bold uppercase tracking-tighter">En ligne</Text>
              </View>
            </View>
          </View>
          <View className="flex-row space-x-4">
            <TouchableOpacity className="w-10 h-10 bg-white/5 rounded-full items-center justify-center">
              <Phone size={20} color="#64748b" />
            </TouchableOpacity>
            <TouchableOpacity className="w-10 h-10 bg-white/5 rounded-full items-center justify-center">
              <MoreVertical size={20} color="#64748b" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <ScrollView
        ref={scrollViewRef}
        onContentSizeChange={() => scrollViewRef.current.scrollToEnd({ animated: true })}
        className="flex-1 px-6 pt-6"
        showsVerticalScrollIndicator={false}
      >
        <View className="items-center mb-8">
          <View className="bg-white/5 px-4 py-2 rounded-full">
            <Text className="text-dark-lightest text-[10px] font-bold uppercase tracking-widest">Aujourd'hui</Text>
          </View>
        </View>

        {messages.map((msg) => {
          const isMe = msg.senderId === user.id;
          return (
            <View
              key={msg.id}
              className={`mb-6 max-w-[80%] ${isMe ? 'self-end items-end' : 'self-start items-start'}`}
            >
              <View className={`p-4 rounded-3xl ${isMe ? 'bg-primary-500 rounded-tr-none shadow-lg shadow-primary-500/20' : 'bg-dark-lighter rounded-tl-none border border-white/5'}`}>
                <Text className="text-white leading-5">{msg.text}</Text>
              </View>
              <Text className="text-dark-lightest text-[10px] mt-2 px-1">
                {msg.timestamp.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
          );
        })}
        <View className="h-10" />
      </ScrollView>

      {/* Input Area */}
      <View className="px-6 py-6 bg-dark-lighter border-t border-white/5 pb-10">
        <View className="flex-row items-center bg-dark p-2 rounded-[30px] border border-white/5 shadow-inner">
          <TouchableOpacity className="w-12 h-12 items-center justify-center rounded-full bg-white/5 mr-2">
            <MapPin size={22} color="#64748b" />
          </TouchableOpacity>
          <TextInput
            className="flex-1 text-white px-2 py-3"
            placeholder="Écrivez votre message..."
            placeholderTextColor="#64748b"
            value={message}
            onChangeText={setMessage}
            multiline
          />
          <TouchableOpacity
            onPress={handleSend}
            className={`w-12 h-12 items-center justify-center rounded-full ${message.trim() ? 'bg-primary-500 shadow-lg shadow-primary-500/30' : 'bg-white/5'}`}
          >
            <Send size={22} color={message.trim() ? "white" : "#64748b"} fill={message.trim() ? "white" : "none"} />
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
