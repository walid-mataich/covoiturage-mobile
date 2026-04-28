import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { LogIn, Mail, Lock, ArrowRight } from 'lucide-react-native';
import { apiClient } from '../api/apiClient';

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { login } = useAuth();

  const handleLogin = async () => {
    if (!email || !password) return;
    
    try {
      const response = await apiClient.post('/api/auth/login', { email, password });
      const { token, ...userData } = response.data; // On prend tout sauf le token pour les données user
      await login(token, userData);
    } catch (error) {
      console.error('Login failed', error);
      alert('Erreur de connexion. Vérifiez vos identifiants.');
    }
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-dark"
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View className="flex-1 px-8 pt-20 pb-10">
          <View className="items-center mb-12">
            <View className="w-20 h-20 bg-primary-500 rounded-3xl items-center justify-center shadow-2xl shadow-primary-500/50 mb-6">
              <LogIn size={40} color="white" />
            </View>
            <Text className="text-white text-3xl font-bold">Bienvenue</Text>
            <Text className="text-dark-lightest mt-2">Connectez-vous pour continuer</Text>
          </View>

          <View className="space-y-4">
            <View className="relative">
              <View className="absolute left-4 top-4 z-10">
                <Mail size={20} color="#64748b" />
              </View>
              <TextInput
                placeholder="Email"
                placeholderTextColor="#64748b"
                value={email}
                onChangeText={setEmail}
                className="bg-dark-lighter text-white pl-12 pr-4 py-4 rounded-2xl border border-dark-lightest/20"
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            <View className="relative">
              <View className="absolute left-4 top-4 z-10">
                <Lock size={20} color="#64748b" />
              </View>
              <TextInput
                placeholder="Mot de passe"
                placeholderTextColor="#64748b"
                value={password}
                onChangeText={setPassword}
                className="bg-dark-lighter text-white pl-12 pr-4 py-4 rounded-2xl border border-dark-lightest/20"
                secureTextEntry
              />
            </View>

            <TouchableOpacity className="items-end">
              <Text className="text-primary-400 font-medium">Mot de passe oublié ?</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              onPress={handleLogin}
              className="bg-primary-500 py-4 rounded-2xl flex-row items-center justify-center shadow-lg shadow-primary-500/30 mt-6"
            >
              <Text className="text-white text-lg font-bold mr-2">Se connecter</Text>
              <ArrowRight size={20} color="white" />
            </TouchableOpacity>
          </View>

          <View className="flex-1 justify-end items-center mt-10">
            <View className="flex-row">
              <Text className="text-dark-lightest">Pas de compte ? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Register')}>
                <Text className="text-primary-400 font-bold">S'inscrire</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
