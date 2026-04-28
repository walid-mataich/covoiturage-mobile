import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, RefreshControl, Alert } from 'react-native';
import { MapPin, Calendar, Clock, DollarSign, User, ArrowLeft, Check, X } from 'lucide-react-native';
import { apiClient } from '../api/apiClient';
import { useAuth } from '../context/AuthContext';

export default function ReceivedOffersScreen({ route, navigation }) {
  const { rideRequest } = route.params;
  const { user } = useAuth();
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchOffers();
  }, []);

  const fetchOffers = async () => {
    try {
      const response = await apiClient.get(`/api/bookings/driver-offers/ride-request/${rideRequest.id}`);
      // Fetch driver details for each offer
      const offersWithDrivers = await Promise.all(response.data.map(async (offer) => {
        try {
          const driverRes = await apiClient.get(`/api/users/${offer.driverId}`);
          return { ...offer, driver: driverRes.data };
        } catch (e) {
          return { ...offer, driver: { firstName: 'Conducteur', lastName: '' } };
        }
      }));
      setOffers(offersWithDrivers);
    } catch (error) {
      console.error('Failed to fetch offers:', error);
      Alert.alert('Erreur', 'Impossible de charger les offres.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleAction = async (offerId, action) => {
    try {
      const endpoint = `/api/bookings/driver-offers/${offerId}/${action}`;
      await apiClient.patch(endpoint, {}, {
        headers: { 'X-User-Id': user.id }
      });

      Alert.alert(
        'Succès',
        action === 'accept' ? 'Offre acceptée ! Un trajet a été créé.' : 'Offre refusée.',
        [{ text: 'OK', onPress: () => {
          if (action === 'accept') navigation.navigate('Bookings');
          else fetchOffers();
        }}]
      );
    } catch (error) {
      console.error(`Failed to ${action} offer:`, error);
      Alert.alert('Erreur', error.response?.data?.message || 'Une erreur est survenue.');
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchOffers();
  };

  return (
    <View className="flex-1 bg-dark pt-12">
      <View className="px-6 mb-6 flex-row items-center">
        <TouchableOpacity 
          onPress={() => navigation.goBack()}
          className="w-10 h-10 bg-dark-lighter rounded-full items-center justify-center mr-4"
        >
          <ArrowLeft size={20} color="white" />
        </TouchableOpacity>
        <View>
          <Text className="text-white text-2xl font-bold">Offres Reçues</Text>
          <Text className="text-dark-lightest text-xs">{rideRequest.departureCity} → {rideRequest.destinationCity}</Text>
        </View>
      </View>

      <ScrollView 
        className="flex-1 px-6"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#334cff" />}
      >
        {loading ? (
          <Text className="text-dark-lightest text-center mt-10">Chargement des offres...</Text>
        ) : offers.length === 0 ? (
          <View className="items-center justify-center mt-20">
            <Clock size={48} color="#334cff" opacity={0.5} />
            <Text className="text-dark-lightest text-center mt-4">Aucune offre pour le moment.</Text>
            <Text className="text-dark-lightest/60 text-xs text-center px-10 mt-2">Dès qu'un conducteur propose un trajet, il apparaîtra ici.</Text>
          </View>
        ) : (
          offers.map((offer) => (
            <View key={offer.id} className="bg-dark-lighter p-5 rounded-3xl mb-4 border border-white/5 shadow-sm">
              <View className="flex-row items-center mb-4">
                <View className="w-12 h-12 bg-primary-500/20 rounded-2xl items-center justify-center mr-4">
                  <User size={24} color="#334cff" />
                </View>
                <View className="flex-1">
                  <Text className="text-white font-bold">{offer.driver?.firstName} {offer.driver?.lastName}</Text>
                  <View className="flex-row items-center">
                    <Clock size={12} color="#64748b" />
                    <Text className="text-dark-lightest text-xs ml-1">
                      {new Date(offer.proposedDepartureTime).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  </View>
                </View>
                <View className="items-end">
                  <Text className="text-primary-400 font-bold text-lg">{offer.proposedPrice} DH</Text>
                  <Text className="text-dark-lightest text-[10px]">Prix proposé</Text>
                </View>
              </View>

              {offer.message && (
                <View className="bg-dark/50 p-3 rounded-2xl mb-4 border border-white/5">
                  <Text className="text-dark-lightest text-xs italic">"{offer.message}"</Text>
                </View>
              )}

              {offer.status === 'PENDING' ? (
                <View className="flex-row space-x-3">
                  <TouchableOpacity 
                    onPress={() => handleAction(offer.id, 'reject')}
                    className="flex-1 bg-red-500/10 py-3 rounded-xl border border-red-500/20 items-center justify-center flex-row"
                  >
                    <X size={16} color="#ef4444" />
                    <Text className="text-red-500 font-bold ml-2">Refuser</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    onPress={() => handleAction(offer.id, 'accept')}
                    className="flex-1 bg-emerald-500 py-3 rounded-xl items-center justify-center flex-row shadow-lg shadow-emerald-500/30"
                  >
                    <Check size={16} color="white" />
                    <Text className="text-white font-bold ml-2">Accepter</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View className="items-center py-2">
                  <Text className={`font-bold ${offer.status === 'ACCEPTED' ? 'text-emerald-500' : 'text-red-500'}`}>
                    Offre {offer.status === 'ACCEPTED' ? 'acceptée' : 'refusée'}
                  </Text>
                </View>
              )}
            </View>
          ))
        )}
        <View className="h-10" />
      </ScrollView>
    </View>
  );
}
