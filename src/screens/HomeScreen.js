import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, RefreshControl } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { LogOut, Search, MapPin, Calendar, PlusSquare, Users } from 'lucide-react-native';
import { apiClient } from '../api/apiClient';

export default function HomeScreen() {
  const { user, logout } = useAuth();
  const navigation = useNavigation();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('main'); // 'main' (offers for passengers, my-trips for drivers) or 'requests' (nearby requests for drivers)

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    try {
      setLoading(true);
      let endpoint = '';
      if (user?.role === 'PASSENGER') {
        endpoint = '/api/trips/offers/nearby?lat=33.23&lng=-8.50';
      } else {
        // DRIVER
        endpoint = activeTab === 'main' ? '/api/trips/offers/my-trips' : '/api/trips/requests/nearby?lat=33.23&lng=-8.50';
      }
      
      const response = await apiClient.get(endpoint);
      setData(response.data);
    } catch (error) {
      console.error('Failed to fetch data', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  return (
    <ScrollView 
      className="flex-1 bg-dark"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#334cff" />}
    >
      <View className="px-6 pt-16 pb-8">
        <View className="flex-row justify-between items-center mb-8">
          <View>
            <Text className="text-dark-lightest text-lg">Bonjour,</Text>
            <Text className="text-white text-2xl font-bold">{user?.firstName || 'Utilisateur'}</Text>
          </View>
          <TouchableOpacity 
            onPress={logout}
            className="w-12 h-12 bg-dark-lighter rounded-full items-center justify-center border border-dark-lightest/10"
          >
            <LogOut size={20} color="#ef4444" />
          </TouchableOpacity>
        </View>

        <View className="bg-primary-500 p-6 rounded-3xl mb-8 shadow-xl shadow-primary-500/20">
          <Text className="text-white text-xl font-bold mb-2">
            {user?.role === 'DRIVER' ? 'Partagez votre route' : 'Où allez-vous ?'}
          </Text>
          <Text className="text-primary-100 mb-6">
            {user?.role === 'DRIVER' 
              ? 'Publiez un trajet et économisez sur vos frais de voyage.' 
              : 'Trouvez un trajet parmi des milliers de destinations.'}
          </Text>
          
          <TouchableOpacity 
            onPress={() => user?.role === 'DRIVER' ? navigation.navigate('Publish') : navigation.navigate('Request')}
            className="bg-white/10 p-4 rounded-2xl flex-row items-center border border-white/20"
          >
            <PlusSquare size={20} color="white" />
            <Text className="text-white font-bold ml-3">
              {user?.role === 'DRIVER' ? 'Publier un nouveau trajet' : 'Demander un trajet'}
            </Text>
          </TouchableOpacity>
        </View>

        {user?.role === 'DRIVER' && (
          <View className="flex-row mb-6 bg-dark-lighter p-1 rounded-2xl border border-white/5">
            <TouchableOpacity 
              onPress={() => setActiveTab('main')}
              className={`flex-1 py-3 rounded-xl items-center ${activeTab === 'main' ? 'bg-primary-500' : ''}`}
            >
              <Text className={`font-bold ${activeTab === 'main' ? 'text-white' : 'text-dark-lightest'}`}>Mes Trajets</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              onPress={() => setActiveTab('requests')}
              className={`flex-1 py-3 rounded-xl items-center ${activeTab === 'requests' ? 'bg-primary-500' : ''}`}
            >
              <Text className={`font-bold ${activeTab === 'requests' ? 'text-white' : 'text-dark-lightest'}`}>Demandes Proches</Text>
            </TouchableOpacity>
          </View>
        )}

        <Text className="text-white text-xl font-bold mb-4">
          {user?.role === 'DRIVER' 
            ? (activeTab === 'main' ? 'Vos trajets récents' : 'Passagers à proximité') 
            : 'Trajets disponibles'}
        </Text>
        
        {loading ? (
          <Text className="text-dark-lightest text-center mt-10">Chargement...</Text>
        ) : data.length === 0 ? (
          <Text className="text-dark-lightest text-center mt-10">Aucun résultat trouvé.</Text>
        ) : (
          data.map((item) => (
            <TouchableOpacity 
              key={item.id} 
              onPress={() => {
                if (user?.role === 'DRIVER' && activeTab === 'requests') {
                  navigation.navigate('RideRequestDetails', { request: item });
                } else {
                  navigation.navigate('TripDetails', { trip: item });
                }
              }}
              className="bg-dark-lighter p-4 rounded-3xl mb-4 border border-dark-lightest/10 shadow-sm"
              activeOpacity={0.7}
            >
              <View className="flex-row justify-between mb-3">
                <View className="flex-row items-center">
                  <View className="w-8 h-8 bg-primary-500/10 rounded-full items-center justify-center mr-3">
                    <MapPin size={16} color="#334cff" />
                  </View>
                  <Text className="text-white font-medium">{item.departureCity} → {item.destinationCity}</Text>
                </View>
                <Text className="text-primary-400 font-bold">
                  {item.pricePerSeat || item.maxBudget} DH
                </Text>
              </View>
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center">
                  <Calendar size={14} color="#64748b" />
                  <Text className="text-dark-lightest text-xs ml-2">
                    {new Date(item.departureTime || item.desiredDepartureTime).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </View>
                <View className="flex-row items-center bg-white/5 px-2 py-1 rounded-lg">
                  <Users size={12} color="#64748b" />
                  <Text className="text-dark-lightest text-[10px] ml-1">
                    {item.availableSeats || item.seatsNeeded} { (item.availableSeats || item.seatsNeeded) > 1 ? 'pl.' : 'pl.' }
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}
      </View>
    </ScrollView>
  );
}
