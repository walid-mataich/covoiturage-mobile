import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, Dimensions } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { MapPin, Calendar, Users, DollarSign, ArrowLeft, ShieldCheck, Car, User } from 'lucide-react-native';
import { apiClient } from '../api/apiClient';
import { useAuth } from '../context/AuthContext';

const { width } = Dimensions.get('window');

export default function TripDetailsScreen({ route, navigation }) {
  const { trip } = route.params;
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [seatsToBook, setSeatsToBook] = useState(1);
  const [driver, setDriver] = useState(null);
  const [loadingDriver, setLoadingDriver] = useState(true);

  useEffect(() => {
    fetchDriverInfo();
  }, []);

  const fetchDriverInfo = async () => {
    try {
      const response = await apiClient.get(`/api/users/${trip.driverId}`);
      setDriver(response.data);
    } catch (error) {
      console.error('Failed to fetch driver info:', error);
    } finally {
      setLoadingDriver(false);
    }
  };

  const handleBooking = async () => {
    if (user?.role !== 'PASSENGER') {
      Alert.alert('Action non autorisée', 'Seuls les passagers peuvent réserver un trajet.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        tripId: trip.id,
        bookingType: 'FROM_TRIP_OFFER',
        seatsBooked: seatsToBook,
        proposedPrice: trip.pricePerSeat
      };

      await apiClient.post('/api/bookings', payload, {
        headers: { 'X-User-Id': user.id }
      });

      Alert.alert(
        'Succès',
        'Votre demande de réservation a été envoyée au conducteur !',
        [{ text: 'OK', onPress: () => navigation.navigate('Home') }]
      );
    } catch (error) {
      console.error('Booking failed:', error.response?.data || error.message);
      Alert.alert('Erreur', error.response?.data?.message || 'Impossible de réserver ce trajet.');
    } finally {
      setLoading(false);
    }
  };

  const departureDate = new Date(trip.departureTime);

  return (
    <View className="flex-1 bg-dark">
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header Map Preview */}
        <View className="h-64">
          <MapView
            className="flex-1"
            initialRegion={{
              latitude: ((trip.departureLat || 33.23) + (trip.destinationLat || 33.23)) / 2,
              longitude: ((trip.departureLng || -8.50) + (trip.destinationLng || -8.50)) / 2,
              latitudeDelta: Math.abs((trip.departureLat || 33.23) - (trip.destinationLat || 33.23)) * 2 || 0.05,
              longitudeDelta: Math.abs((trip.departureLng || -8.50) - (trip.destinationLng || -8.50)) * 2 || 0.05,
            }}
            scrollEnabled={false}
            zoomEnabled={false}
          >
            {trip.departureLat != null && trip.departureLng != null && (
              <Marker coordinate={{ latitude: trip.departureLat, longitude: trip.departureLng }} pinColor="#10b981" />
            )}
            {trip.destinationLat != null && trip.destinationLng != null && (
              <Marker coordinate={{ latitude: trip.destinationLat, longitude: trip.destinationLng }} pinColor="#ef4444" />
            )}
          </MapView>
          <TouchableOpacity 
            onPress={() => navigation.goBack()}
            className="absolute top-12 left-6 w-12 h-12 bg-dark/80 rounded-full items-center justify-center border border-white/10"
          >
            <ArrowLeft size={24} color="white" />
          </TouchableOpacity>
        </View>

        <View className="px-6 -mt-10 bg-dark rounded-t-[40px] pt-8 pb-32">
          {/* Cities & Price */}
          <View className="flex-row justify-between items-start mb-8">
            <View className="flex-1 mr-4">
              <Text className="text-primary-400 font-bold uppercase tracking-widest text-xs mb-2">Itinéraire</Text>
              <Text className="text-white text-2xl font-bold">{trip.departureCity} → {trip.destinationCity}</Text>
            </View>
            <View className="bg-primary-500/10 px-4 py-2 rounded-2xl border border-primary-500/20">
              <Text className="text-primary-400 text-xl font-bold">{trip.pricePerSeat} DH</Text>
              <Text className="text-primary-400/60 text-[10px] text-center">par place</Text>
            </View>
          </View>

          {/* Details Grid */}
          <View className="flex-row flex-wrap mb-8">
            <View className="w-1/2 p-2">
              <View className="bg-dark-lighter p-4 rounded-3xl border border-white/5">
                <Calendar size={20} color="#334cff" />
                <Text className="text-dark-lightest text-xs mt-2">Date</Text>
                <Text className="text-white font-bold">{departureDate.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</Text>
              </View>
            </View>
            <View className="w-1/2 p-2">
              <View className="bg-dark-lighter p-4 rounded-3xl border border-white/5">
                <Users size={20} color="#334cff" />
                <Text className="text-dark-lightest text-xs mt-2">Places</Text>
                <Text className="text-white font-bold">{trip.availableSeats} disponibles</Text>
              </View>
            </View>
          </View>

          {/* Address Info */}
          <View className="bg-dark-lighter p-6 rounded-3xl border border-white/5 mb-8">
            <View className="flex-row mb-6">
              <View className="items-center mr-4">
                <View className="w-3 h-3 rounded-full bg-emerald-500" />
                <View className="w-0.5 h-12 bg-white/10 my-1" />
                <View className="w-3 h-3 rounded-full bg-red-500" />
              </View>
              <View className="flex-1 justify-between py-1">
                <View>
                  <Text className="text-dark-lightest text-xs">Départ</Text>
                  <Text className="text-white font-medium">{trip.departureAddress}</Text>
                </View>
                <View>
                  <Text className="text-dark-lightest text-xs">Arrivée</Text>
                  <Text className="text-white font-medium">{trip.destinationAddress}</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Driver Card */}
          <Text className="text-primary-400 font-bold uppercase tracking-widest text-xs mb-4 ml-1">Conducteur</Text>
          <View className="bg-dark-lighter p-4 rounded-3xl border border-white/5 flex-row items-center mb-8">
            <View className="w-12 h-12 bg-primary-500/20 rounded-2xl items-center justify-center mr-4">
              <User size={24} color="#334cff" />
            </View>
            <View className="flex-1">
              <Text className="text-white font-bold">
                {loadingDriver ? 'Chargement...' : `${driver?.firstName} ${driver?.lastName}`}
              </Text>
              <View className="flex-row items-center">
                <ShieldCheck size={14} color="#10b981" />
                <Text className="text-emerald-500 text-xs ml-1">
                  {driver?.isVerified ? 'Profil vérifié' : 'Conducteur'}
                </Text>
                {driver?.averageRating > 0 && (
                  <Text className="text-primary-400 text-xs ml-2">⭐ {driver.averageRating.toFixed(1)}</Text>
                )}
              </View>
            </View>
            <View className="bg-white/5 p-3 rounded-xl">
              <Car size={20} color="#64748b" />
            </View>
          </View>

          {/* Description */}
          {trip.description && (
            <>
              <Text className="text-primary-400 font-bold uppercase tracking-widest text-xs mb-4 ml-1">Notes du conducteur</Text>
              <View className="bg-dark-lighter p-6 rounded-3xl border border-white/5 mb-8">
                <Text className="text-dark-lightest leading-6">{trip.description}</Text>
              </View>
            </>
          )}
        </View>
      </ScrollView>

      {/* Action Footer */}
      {user?.role === 'PASSENGER' && (
        <View className="absolute bottom-0 left-0 right-0 bg-dark/80 px-6 pt-6 pb-10 border-t border-white/5">
          <View className="flex-row items-center justify-between mb-4">
            <Text className="text-white font-bold">Nombre de places</Text>
            <View className="flex-row items-center bg-dark-lighter rounded-2xl border border-white/10">
              <TouchableOpacity 
                onPress={() => setSeatsToBook(Math.max(1, seatsToBook - 1))}
                className="px-4 py-2"
              >
                <Text className="text-white text-xl">-</Text>
              </TouchableOpacity>
              <Text className="text-white font-bold px-4">{seatsToBook}</Text>
              <TouchableOpacity 
                onPress={() => setSeatsToBook(Math.min(trip.availableSeats, seatsToBook + 1))}
                className="px-4 py-2"
              >
                <Text className="text-white text-xl">+</Text>
              </TouchableOpacity>
            </View>
          </View>
          <TouchableOpacity
            onPress={handleBooking}
            disabled={loading}
            className={`bg-primary-500 py-5 rounded-2xl flex-row items-center justify-center shadow-2xl shadow-primary-500/50 ${loading ? 'opacity-70' : ''}`}
          >
            <Text className="text-white font-bold text-lg mr-2">
              {loading ? 'Réservation...' : 'Réserver maintenant'}
            </Text>
            {!loading && <ShieldCheck size={20} color="white" />}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}
