import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, Alert } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { User, Mail, Lock, Phone, ArrowRight, Car, Hash, Users } from 'lucide-react-native';
import { apiClient } from '../api/apiClient';

export default function RegisterScreen({ navigation }) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [role, setRole] = useState('PASSENGER'); // Default role
  const [vehicleBrand, setVehicleBrand] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [vehicleSeats, setVehicleSeats] = useState('4');
  const { login } = useAuth();

  const handleRegister = async () => {
    if (!email || !password || !firstName || !lastName || !phoneNumber) {
      Alert.alert('Erreur', 'Veuillez remplir tous les champs personnels');
      return;
    }

    if (role === 'DRIVER' && (!vehicleBrand || !vehicleModel || !vehiclePlate)) {
      Alert.alert('Erreur', 'Veuillez remplir les informations de votre véhicule');
      return;
    }
    
    try {
      const response = await apiClient.post('/api/auth/register', { 
        firstName, 
        lastName, 
        email, 
        password,
        phoneNumber,
        role,
        vehicleBrand: role === 'DRIVER' ? vehicleBrand : null,
        vehicleModel: role === 'DRIVER' ? vehicleModel : null,
        vehiclePlate: role === 'DRIVER' ? vehiclePlate : null,
        vehicleSeats: role === 'DRIVER' ? parseInt(vehicleSeats) : null
      });
      const { token, ...userData } = response.data;
      await login(token, userData);
    } catch (error) {
      console.error('Registration failed', error.response?.data);
      const serverErrors = error.response?.data;
      if (serverErrors && typeof serverErrors === 'object') {
        const firstError = Object.values(serverErrors)[0];
        Alert.alert('Erreur de validation', firstError);
      } else {
        Alert.alert('Erreur', 'L\'inscription a échoué. Vérifiez vos informations.');
      }
    }
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-dark"
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View className="flex-1 px-8 pt-12 pb-10">
          <View className="items-center mb-10">
            <View className="w-16 h-16 bg-primary-500 rounded-2xl items-center justify-center mb-4">
              <User size={32} color="white" />
            </View>
            <Text className="text-white text-3xl font-bold">Créer un compte</Text>
            <Text className="text-dark-lightest mt-2 text-center">Rejoignez la communauté de covoiturage</Text>
          </View>

          <View className="space-y-4">
            <View className="flex-row space-x-4 mb-4">
              <View className="flex-1">
                <Text className="text-dark-lightest mb-2 ml-1">Prénom</Text>
                <View className="bg-dark-lighter border border-dark-lightest/20 rounded-2xl px-4 py-4">
                  <TextInput
                    placeholder="Prénom"
                    placeholderTextColor="#64748b"
                    className="text-white"
                    value={firstName}
                    onChangeText={setFirstName}
                  />
                </View>
              </View>
              <View className="flex-1">
                <Text className="text-dark-lightest mb-2 ml-1">Nom</Text>
                <View className="bg-dark-lighter border border-dark-lightest/20 rounded-2xl px-4 py-4">
                  <TextInput
                    placeholder="Nom"
                    placeholderTextColor="#64748b"
                    className="text-white"
                    value={lastName}
                    onChangeText={setLastName}
                  />
                </View>
              </View>
            </View>

            <View className="mb-4">
              <Text className="text-dark-lightest mb-2 ml-1">Téléphone</Text>
              <View className="bg-dark-lighter border border-dark-lightest/20 rounded-2xl flex-row items-center px-4 py-4">
                <Phone size={20} color="#64748b" />
                <TextInput
                  placeholder="+212 6..."
                  placeholderTextColor="#64748b"
                  className="flex-1 text-white ml-3"
                  keyboardType="phone-pad"
                  value={phoneNumber}
                  onChangeText={setPhoneNumber}
                />
              </View>
            </View>

            <View className="mb-4">
              <Text className="text-dark-lightest mb-2 ml-1">Email</Text>
              <View className="bg-dark-lighter border border-dark-lightest/20 rounded-2xl flex-row items-center px-4 py-4">
                <Mail size={20} color="#64748b" />
                <TextInput
                  placeholder="votre@email.com"
                  placeholderTextColor="#64748b"
                  className="flex-1 text-white ml-3"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  onChangeText={setEmail}
                />
              </View>
            </View>

            <View className="mb-8">
              <Text className="text-dark-lightest mb-2 ml-1">Mot de passe</Text>
              <View className="bg-dark-lighter border border-dark-lightest/20 rounded-2xl flex-row items-center px-4 py-4">
                <Lock size={20} color="#64748b" />
                <TextInput
                  placeholder="••••••••"
                  placeholderTextColor="#64748b"
                  className="flex-1 text-white ml-3"
                  secureTextEntry
                  value={password}
                  onChangeText={setPassword}
                />
              </View>
            </View>

            <View className="mb-8">
              <Text className="text-dark-lightest mb-3 ml-1">Je suis un...</Text>
              <View className="flex-row space-x-4">
                <TouchableOpacity 
                  onPress={() => setRole('PASSENGER')}
                  className={`flex-1 py-4 rounded-2xl border-2 items-center ${role === 'PASSENGER' ? 'bg-primary-500/20 border-primary-500' : 'bg-dark-lighter border-dark-lightest/20'}`}
                >
                  <Text className={`font-bold ${role === 'PASSENGER' ? 'text-primary-400' : 'text-dark-lightest'}`}>Passager</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  onPress={() => setRole('DRIVER')}
                  className={`flex-1 py-4 rounded-2xl border-2 items-center ${role === 'DRIVER' ? 'bg-primary-500/20 border-primary-500' : 'bg-dark-lighter border-dark-lightest/20'}`}
                >
                  <Text className={`font-bold ${role === 'DRIVER' ? 'text-primary-400' : 'text-dark-lightest'}`}>Chauffeur</Text>
                </TouchableOpacity>
              </View>
            </View>

            {role === 'DRIVER' && (
              <View className="mt-4 p-4 bg-primary-500/5 rounded-3xl border border-primary-500/10 mb-8">
                <Text className="text-primary-400 font-bold mb-4 ml-1">Informations du véhicule</Text>
                
                <View className="flex-row space-x-4 mb-4">
                  <View className="flex-1">
                    <View className="bg-dark-lighter border border-dark-lightest/20 rounded-2xl flex-row items-center px-4 py-4">
                      <Car size={20} color="#64748b" />
                      <TextInput
                        placeholder="Marque"
                        placeholderTextColor="#64748b"
                        className="flex-1 text-white ml-3"
                        value={vehicleBrand}
                        onChangeText={setVehicleBrand}
                      />
                    </View>
                  </View>
                  <View className="flex-1">
                    <View className="bg-dark-lighter border border-dark-lightest/20 rounded-2xl flex-row items-center px-4 py-4">
                      <TextInput
                        placeholder="Modèle"
                        placeholderTextColor="#64748b"
                        className="flex-1 text-white"
                        value={vehicleModel}
                        onChangeText={setVehicleModel}
                      />
                    </View>
                  </View>
                </View>

                <View className="flex-row space-x-4">
                  <View className="flex-1">
                    <View className="bg-dark-lighter border border-dark-lightest/20 rounded-2xl flex-row items-center px-4 py-4">
                      <Hash size={20} color="#64748b" />
                      <TextInput
                        placeholder="Matricule"
                        placeholderTextColor="#64748b"
                        className="flex-1 text-white ml-3"
                        value={vehiclePlate}
                        onChangeText={setVehiclePlate}
                      />
                    </View>
                  </View>
                  <View className="w-24">
                    <View className="bg-dark-lighter border border-dark-lightest/20 rounded-2xl flex-row items-center px-4 py-4">
                      <Users size={18} color="#64748b" />
                      <TextInput
                        placeholder="Places"
                        placeholderTextColor="#64748b"
                        className="flex-1 text-white ml-2 text-center"
                        keyboardType="numeric"
                        value={vehicleSeats}
                        onChangeText={setVehicleSeats}
                      />
                    </View>
                  </View>
                </View>
              </View>
            )}

            <TouchableOpacity 
              onPress={handleRegister}
              className="bg-primary-500 py-4 rounded-2xl flex-row items-center justify-center shadow-lg shadow-primary-500/30"
            >
              <Text className="text-white font-bold text-lg mr-2">S'inscrire</Text>
              <ArrowRight size={20} color="white" />
            </TouchableOpacity>

            <View className="flex-row justify-center mt-8">
              <Text className="text-dark-lightest">Déjà un compte ? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                <Text className="text-primary-400 font-bold">Se connecter</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
