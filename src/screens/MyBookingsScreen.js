import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, RefreshControl, Alert } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../api/apiClient';
import { Calendar, MapPin, CheckCircle, XCircle, Clock, Check } from 'lucide-react-native';

export default function MyBookingsScreen({ navigation }) {
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [requests, setRequests] = useState([]);
  const [driverOffers, setDriverOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('bookings'); // 'bookings' | 'requests' | 'offers'

  useEffect(() => {
    fetchData();
  }, [user]);

  const fetchData = async () => {
    setLoading(true);
    const promises = [fetchBookings()];
    if (user?.role === 'PASSENGER') {
      promises.push(fetchRequests());
    } else {
      promises.push(fetchDriverOffers());
    }
    await Promise.all(promises);
    setLoading(false);
    setRefreshing(false);
  };

  const fetchBookings = async () => {
    try {
      const endpoint = user?.role === 'DRIVER' ? '/api/bookings/driver-bookings' : '/api/bookings/my-bookings';
      const response = await apiClient.get(endpoint, {
        headers: { 'X-User-Id': user.id }
      });
      setBookings(response.data);
    } catch (error) {
      console.error('Failed to fetch bookings:', error);
    }
  };

  const fetchRequests = async () => {
    if (user?.role !== 'PASSENGER') return;
    try {
      const response = await apiClient.get('/api/trips/requests/my-requests', {
        headers: { 'X-User-Id': user.id }
      });
      setRequests(response.data);
    } catch (error) {
      console.error('Failed to fetch requests:', error);
    }
  };

  const fetchDriverOffers = async () => {
    if (user?.role !== 'DRIVER') return;
    try {
      const response = await apiClient.get('/api/bookings/driver-offers/my-offers', {
        headers: { 'X-User-Id': user.id }
      });
      setDriverOffers(response.data);
    } catch (error) {
      console.error('Failed to fetch driver offers:', error);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const handleAction = async (bookingId, action) => {
    try {
      let endpoint = '';
      let payload = {};

      if (action === 'confirm') endpoint = `/api/bookings/${bookingId}/confirm`;
      else if (action === 'reject') {
        endpoint = `/api/bookings/${bookingId}/reject`;
        payload = { reason: 'Conducteur non disponible' };
      }
      else if (action === 'cancel') {
        endpoint = `/api/bookings/${bookingId}/cancel`;
        payload = { reason: 'Passager a annulé' };
      }

      await apiClient.patch(endpoint, payload, {
        headers: { 'X-User-Id': user.id }
      });

      Alert.alert('Succès', 'Opération réussie');
      fetchBookings(); // Refresh list
    } catch (error) {
      console.error(`Failed to ${action} booking:`, error);
      Alert.alert('Erreur', error.response?.data?.message || 'Une erreur est survenue.');
    }
  };

  const handleRequestAction = async (requestId, action) => {
    try {
      if (action === 'cancel') {
        await apiClient.patch(`/api/trips/requests/${requestId}/cancel`, {}, {
          headers: { 'X-User-Id': user.id }
        });
        Alert.alert('Succès', 'Demande annulée avec succès');
        fetchRequests(); // Refresh requests list
      }
    } catch (error) {
      console.error(`Failed to ${action} request:`, error);
      Alert.alert('Erreur', error.response?.data?.message || 'Une erreur est survenue.');
    }
  };

  const getStatusConfig = (status) => {
    switch (status) {
      case 'PENDING':
        return { color: '#eab308', bg: 'bg-yellow-500/10', border: 'border-yellow-500/30', icon: Clock, text: 'En attente' };
      case 'CONFIRMED':
      case 'ACCEPTED':
      case 'MATCHED':
        return { color: '#10b981', bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', icon: CheckCircle, text: status === 'CONFIRMED' ? 'Confirmé' : 'Acceptée' };
      case 'REJECTED':
      case 'CANCELLED':
        return { color: '#ef4444', bg: 'bg-red-500/10', border: 'border-red-500/30', icon: XCircle, text: status === 'REJECTED' ? 'Refusée' : 'Annulée' };
      default:
        return { color: '#64748b', bg: 'bg-dark-lightest/10', border: 'border-dark-lightest/30', icon: Clock, text: status };
    }
  };

  const canTrack = (departureTime) => {
    if (!departureTime) return false;
    const now = new Date();
    const tripTime = new Date(departureTime);
    const diffInMs = tripTime - now;
    const diffInHours = diffInMs / (1000 * 60 * 60);
    
    // Autoriser le suivi de 1h avant à 4h après (pour couvrir la durée du trajet)
    return diffInHours <= 1 && diffInHours >= -4;
  };

  return (
    <View className="flex-1 bg-dark pt-12">
      <View className="px-6 mb-6">
        <Text className="text-white text-3xl font-bold">
          {user?.role === 'DRIVER' ? 'Mes Trajets' : 'Mes Trajets'}
        </Text>
        <Text className="text-dark-lightest mt-2">
          {user?.role === 'DRIVER' ? 'Gérez vos trajets et vos offres' : 'Suivez l\'état de vos réservations et demandes'}
        </Text>
      </View>

      <View className="px-6 mb-6 flex-row">
        <TouchableOpacity 
          onPress={() => setActiveTab('bookings')}
          className={`flex-1 py-3 items-center border-b-2 ${activeTab === 'bookings' ? 'border-primary-500' : 'border-transparent'}`}
        >
          <Text className={`font-bold ${activeTab === 'bookings' ? 'text-primary-500' : 'text-dark-lightest'}`}>Réservations</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          onPress={() => setActiveTab(user?.role === 'PASSENGER' ? 'requests' : 'offers')}
          className={`flex-1 py-3 items-center border-b-2 ${activeTab !== 'bookings' ? 'border-primary-500' : 'border-transparent'}`}
        >
          <Text className={`font-bold ${activeTab !== 'bookings' ? 'text-primary-500' : 'text-dark-lightest'}`}>
            {user?.role === 'PASSENGER' ? 'Mes Demandes' : 'Mes Offres'}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView 
        className="flex-1 px-6"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#334cff" />}
      >
        {loading ? (
          <Text className="text-dark-lightest text-center mt-10">Chargement...</Text>
        ) : activeTab === 'bookings' ? (
          bookings.length === 0 ? (
            <View className="items-center justify-center mt-20">
              <Clock size={48} color="#334cff" opacity={0.5} />
              <Text className="text-dark-lightest text-center mt-4">Aucune réservation pour le moment.</Text>
            </View>
          ) : (
          bookings.map((booking) => {
            const statusConfig = getStatusConfig(booking.status);
            const StatusIcon = statusConfig.icon;
            const bookingDate = new Date(booking.departureTime);

            return (
              <View key={booking.id} className="bg-dark-lighter p-5 rounded-3xl mb-4 border border-white/5 shadow-sm">
                {/* Header: Status & Price */}
                <View className="flex-row justify-between items-center mb-4">
                  <View className={`flex-row items-center px-3 py-1.5 rounded-xl border ${statusConfig.border} ${statusConfig.bg}`}>
                    <StatusIcon size={14} color={statusConfig.color} />
                    <Text className="font-bold text-xs ml-2 uppercase" style={{ color: statusConfig.color }}>
                      {statusConfig.text}
                    </Text>
                  </View>
                  <Text className="text-primary-400 font-bold text-lg">{booking.totalPrice} DH</Text>
                </View>

                {/* Route */}
                <View className="flex-row items-center mb-4 bg-dark/50 p-3 rounded-2xl">
                  <View className="w-8 h-8 bg-primary-500/20 rounded-full items-center justify-center mr-3">
                    <MapPin size={16} color="#334cff" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-white font-bold">{booking.departureCity} → {booking.destinationCity}</Text>
                    <View className="flex-row items-center mt-1">
                      <Calendar size={12} color="#64748b" />
                      <Text className="text-dark-lightest text-xs ml-1">
                        {bookingDate.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </Text>
                    </View>
                  </View>
                </View>

                <View className="flex-row justify-between mb-4">
                  <View>
                    <Text className="text-dark-lightest text-xs">Places réservées</Text>
                    <Text className="text-white font-medium">{booking.seatsBooked} {booking.seatsBooked > 1 ? 'places' : 'place'}</Text>
                  </View>
                  <View className="items-end">
                    <Text className="text-dark-lightest text-xs">ID Demande</Text>
                    <Text className="text-white font-medium text-xs opacity-50">{booking.id.substring(0, 8).toUpperCase()}</Text>
                  </View>
                </View>

                {/* Actions */}
                {user?.role === 'DRIVER' && (
                  <View className="mt-2 border-t border-white/5 pt-4">
                    {booking.status === 'PENDING' ? (
                      <View className="flex-row space-x-3">
                        <TouchableOpacity 
                          onPress={() => handleAction(booking.id, 'reject')}
                          className="flex-1 bg-red-500/10 py-3 rounded-xl border border-red-500/20 items-center"
                        >
                          <Text className="text-red-500 font-bold">Refuser</Text>
                        </TouchableOpacity>
                        <TouchableOpacity 
                          onPress={() => handleAction(booking.id, 'confirm')}
                          className="flex-1 bg-emerald-500 py-3 rounded-xl items-center flex-row justify-center shadow-lg shadow-emerald-500/30"
                        >
                          <Check size={16} color="white" />
                          <Text className="text-white font-bold ml-2">Accepter</Text>
                        </TouchableOpacity>
                      </View>
                    ) : booking.status === 'CONFIRMED' ? (
                      canTrack(booking.departureTime) ? (
                        <TouchableOpacity 
                          onPress={() => navigation.navigate('RideTracking', { ride: booking })}
                          className="bg-emerald-500 py-3 rounded-xl flex-row items-center justify-center shadow-lg shadow-emerald-500/30"
                        >
                          <MapPin size={16} color="white" />
                          <Text className="text-white font-bold ml-2">Suivre le trajet</Text>
                        </TouchableOpacity>
                      ) : (
                        <View className="bg-dark-lightest/10 py-3 rounded-xl border border-white/10 items-center">
                          <Text className="text-dark-lightest text-xs font-bold italic text-center">
                            Suivi disponible 1h avant le départ
                          </Text>
                        </View>
                      )
                    ) : null}
                  </View>
                )}

                {user?.role === 'PASSENGER' && (booking.status === 'PENDING' || booking.status === 'CONFIRMED') && (
                  <View className="mt-2 border-t border-white/5 pt-4 space-y-3">
                    {booking.status === 'CONFIRMED' && (
                      canTrack(booking.departureTime) ? (
                        <TouchableOpacity 
                          onPress={() => navigation.navigate('RideTracking', { ride: booking })}
                          className="bg-primary-500 py-3 rounded-xl flex-row items-center justify-center shadow-lg shadow-primary-500/30"
                        >
                          <MapPin size={16} color="white" />
                          <Text className="text-white font-bold ml-2">Suivre le trajet</Text>
                        </TouchableOpacity>
                      ) : (
                        <View className="bg-dark-lightest/10 py-3 rounded-xl border border-white/10 items-center">
                          <Text className="text-dark-lightest text-xs font-bold italic text-center">
                            Suivi et Chat disponibles 1h avant le départ
                          </Text>
                        </View>
                      )
                    )}
                    <TouchableOpacity 
                      onPress={() => handleAction(booking.id, 'cancel')}
                      className="bg-dark-lightest/10 py-3 rounded-xl border border-white/10 items-center"
                    >
                      <Text className="text-white font-bold">Annuler la réservation</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })
          )
        ) : activeTab === 'requests' ? (
          requests.length === 0 ? (
            <View className="items-center justify-center mt-20">
              <Clock size={48} color="#334cff" opacity={0.5} />
              <Text className="text-dark-lightest text-center mt-4">Aucune demande publiée pour le moment.</Text>
            </View>
          ) : (
            requests.map((req) => {
              const statusConfig = getStatusConfig(req.status);
              const StatusIcon = statusConfig.icon;
              const reqDate = new Date(req.desiredDepartureTime);

              return (
                <View key={req.id} className="bg-dark-lighter p-5 rounded-3xl mb-4 border border-white/5 shadow-sm">
                  {/* Header: Status & Budget */}
                  <View className="flex-row justify-between items-center mb-4">
                    <View className={`flex-row items-center px-3 py-1.5 rounded-xl border ${statusConfig.border} ${statusConfig.bg}`}>
                      <StatusIcon size={14} color={statusConfig.color} />
                      <Text className="font-bold text-xs ml-2 uppercase" style={{ color: statusConfig.color }}>
                        {statusConfig.text}
                      </Text>
                    </View>
                    <Text className="text-primary-400 font-bold text-lg">{req.maxBudget} DH</Text>
                  </View>

                  {/* Route */}
                  <View className="flex-row items-center mb-4 bg-dark/50 p-3 rounded-2xl">
                    <View className="w-8 h-8 bg-primary-500/20 rounded-full items-center justify-center mr-3">
                      <MapPin size={16} color="#334cff" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-white font-bold">{req.departureCity} → {req.destinationCity}</Text>
                      <View className="flex-row items-center mt-1">
                        <Calendar size={12} color="#64748b" />
                        <Text className="text-dark-lightest text-xs ml-1">
                          {reqDate.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View className="flex-row justify-between mb-4">
                    <View>
                      <Text className="text-dark-lightest text-xs">Places demandées</Text>
                      <Text className="text-white font-medium">{req.seatsNeeded} {req.seatsNeeded > 1 ? 'places' : 'place'}</Text>
                    </View>
                    <View className="items-end">
                      <Text className="text-dark-lightest text-xs">ID Demande</Text>
                      <Text className="text-white font-medium text-xs opacity-50">{req.id.substring(0, 8).toUpperCase()}</Text>
                    </View>
                  </View>

                  {/* Actions */}
                  {req.status === 'PENDING' ? (
                    <View className="flex-row space-x-3 mt-2 border-t border-white/5 pt-4">
                      <TouchableOpacity 
                        onPress={() => handleRequestAction(req.id, 'cancel')}
                        className="flex-1 bg-dark-lightest/10 py-3 rounded-xl border border-white/10 items-center"
                      >
                        <Text className="text-white font-bold">Annuler</Text>
                      </TouchableOpacity>
                      <TouchableOpacity 
                        onPress={() => navigation.navigate('ReceivedOffers', { rideRequest: req })}
                        className="flex-1 bg-primary-500 py-3 rounded-xl items-center shadow-lg shadow-primary-500/30"
                      >
                        <Text className="text-white font-bold">Voir les offres</Text>
                      </TouchableOpacity>
                    </View>
                  ) : req.status === 'MATCHED' ? (
                    <View className="mt-2 border-t border-white/5 pt-4">
                      {canTrack(req.desiredDepartureTime) ? (
                        <TouchableOpacity 
                          onPress={() => {
                            const relatedBooking = bookings.find(b => b.tripId === req.id);
                            navigation.navigate('RideTracking', { ride: relatedBooking || req });
                          }}
                          className="bg-primary-500 py-3 rounded-xl flex-row items-center justify-center shadow-lg shadow-primary-500/30"
                        >
                          <MapPin size={16} color="white" />
                          <Text className="text-white font-bold ml-2">Suivre le trajet</Text>
                        </TouchableOpacity>
                      ) : (
                        <View className="bg-dark-lightest/10 py-3 rounded-xl border border-white/5 items-center">
                          <Text className="text-dark-lightest text-xs font-bold italic">
                            Suivi disponible 1h avant le départ
                          </Text>
                        </View>
                      )}
                    </View>
                  ) : null}
                </View>
              );
            })
          )
        ) : (
          driverOffers.length === 0 ? (
            <View className="items-center justify-center mt-20">
              <Clock size={48} color="#334cff" opacity={0.5} />
              <Text className="text-dark-lightest text-center mt-4">Aucune offre réalisée pour le moment.</Text>
            </View>
          ) : (
            driverOffers.map((offer) => {
              const statusConfig = getStatusConfig(offer.status);
              const StatusIcon = statusConfig.icon;
              const offerDate = new Date(offer.proposedDepartureTime);

              return (
                <View key={offer.id} className="bg-dark-lighter p-5 rounded-3xl mb-4 border border-white/5 shadow-sm">
                  {/* Header: Status & Price */}
                  <View className="flex-row justify-between items-center mb-4">
                    <View className={`flex-row items-center px-3 py-1.5 rounded-xl border ${statusConfig.border} ${statusConfig.bg}`}>
                      <StatusIcon size={14} color={statusConfig.color} />
                      <Text className="font-bold text-xs ml-2 uppercase" style={{ color: statusConfig.color }}>
                        {statusConfig.text}
                      </Text>
                    </View>
                    <Text className="text-primary-400 font-bold text-lg">{offer.proposedPrice} DH</Text>
                  </View>

                  {/* Route (if available in DTO) */}
                  <View className="flex-row items-center mb-4 bg-dark/50 p-3 rounded-2xl">
                    <View className="w-8 h-8 bg-primary-500/20 rounded-full items-center justify-center mr-3">
                      <MapPin size={16} color="#334cff" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-white font-bold">
                        {offer.departureCity && offer.destinationCity ? `${offer.departureCity} → ${offer.destinationCity}` : "Offre pour trajet"}
                      </Text>
                      <View className="flex-row items-center mt-1">
                        <Calendar size={12} color="#64748b" />
                        <Text className="text-dark-lightest text-xs ml-1">
                          {offerDate.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {offer.message && (
                    <View className="bg-white/5 p-3 rounded-2xl mb-4">
                      <Text className="text-dark-lightest text-xs italic">"{offer.message}"</Text>
                    </View>
                  )}

                  {offer.status === 'ACCEPTED' && (
                    <View className="mt-4 pt-4 border-t border-white/5">
                      {canTrack(offer.proposedDepartureTime) ? (
                        <TouchableOpacity 
                          onPress={() => navigation.navigate('RideTracking', { ride: offer })}
                          className="bg-emerald-500 py-3 rounded-xl flex-row items-center justify-center shadow-lg shadow-emerald-500/30"
                        >
                          <MapPin size={16} color="white" />
                          <Text className="text-white font-bold ml-2">Suivre le trajet</Text>
                        </TouchableOpacity>
                      ) : (
                        <View className="bg-dark-lightest/10 py-3 rounded-xl border border-white/10 items-center">
                          <Text className="text-dark-lightest text-xs font-bold italic">
                            Disponible 1h avant le départ
                          </Text>
                        </View>
                      )}
                    </View>
                  )}

                  <View className="items-end mt-4">
                    <Text className="text-dark-lightest text-[10px]">ID Offre: {offer.id.substring(0, 8).toUpperCase()}</Text>
                  </View>
                </View>
              );
            })
          )
        )}
        <View className="h-10" />
      </ScrollView>
    </View>
  );
}
