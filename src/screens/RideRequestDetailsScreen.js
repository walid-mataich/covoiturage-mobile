import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, Alert, Dimensions, Platform } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import DateTimePicker from '@react-native-community/datetimepicker';
import { MapPin, Calendar, Users, DollarSign, ArrowLeft, Clock, MessageSquare, Send } from 'lucide-react-native';
import { apiClient } from '../api/apiClient';
import { useAuth } from '../context/AuthContext';

const { width } = Dimensions.get('window');

export default function RideRequestDetailsScreen({ route, navigation }) {
  const { request } = route.params;
  const { user } = useAuth();
  
  const [loading, setLoading] = useState(false);
  const [proposedPrice, setProposedPrice] = useState(request.maxBudget.toString());
  const [proposedDate, setProposedDate] = useState(new Date(request.desiredDepartureTime));
  const [message, setMessage] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  const handleSubmitOffer = async () => {
    if (!proposedPrice || !proposedDate) {
      Alert.alert('Champs manquants', 'Veuillez indiquer un prix et une heure de départ.');
      return;
    }

    setLoading(true);
    try {
      const formattedDate = proposedDate.toISOString();

      const payload = {
        rideRequestId: request.id,
        proposedPrice: parseFloat(proposedPrice),
        proposedDepartureTime: formattedDate.split('.')[0], // Remove ms if needed by backend
        message: message || `Offre pour votre trajet de ${request.departureCity} à ${request.destinationCity}`
      };

      console.log('Sending driver offer:', payload);

      await apiClient.post('/api/bookings/driver-offers', payload, {
        headers: { 'X-User-Id': user.id }
      });

      Alert.alert(
        'Succès',
        'Votre offre a été envoyée au passager !',
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (error) {
      console.error('Offer submission failed:', error.response?.data || error.message);
      Alert.alert('Erreur', error.response?.data?.message || 'Impossible d\'envoyer l\'offre.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View className="flex-1 bg-dark">
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header Map Preview */}
        <View className="h-64">
          <MapView
            className="flex-1"
            initialRegion={{
              latitude: ((request.departureLat || 33.23) + (request.destinationLat || 33.23)) / 2,
              longitude: ((request.departureLng || -8.50) + (request.destinationLng || -8.50)) / 2,
              latitudeDelta: Math.abs((request.departureLat || 33.23) - (request.destinationLat || 33.23)) * 2 || 0.05,
              longitudeDelta: Math.abs((request.departureLng || -8.50) - (request.destinationLng || -8.50)) * 2 || 0.05,
            }}
            scrollEnabled={false}
            zoomEnabled={false}
          >
            {request.departureLat != null && request.departureLng != null && (
              <Marker coordinate={{ latitude: request.departureLat, longitude: request.departureLng }} pinColor="#10b981" />
            )}
            {request.destinationLat != null && request.destinationLng != null && (
              <Marker coordinate={{ latitude: request.destinationLat, longitude: request.destinationLng }} pinColor="#ef4444" />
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
          {/* Cities & Budget */}
          <View className="flex-row justify-between items-start mb-8">
            <View className="flex-1 mr-4">
              <Text className="text-primary-400 font-bold uppercase tracking-widest text-xs mb-2">Demande Passager</Text>
              <Text className="text-white text-2xl font-bold">{request.departureCity} → {request.destinationCity}</Text>
            </View>
            <View className="bg-primary-500/10 px-4 py-2 rounded-2xl border border-primary-500/20">
              <Text className="text-primary-400 text-xl font-bold">{request.maxBudget} DH</Text>
              <Text className="text-primary-400/60 text-[10px] text-center">budget max</Text>
            </View>
          </View>

          {/* Details Grid */}
          <View className="flex-row flex-wrap mb-8">
            <View className="w-1/2 p-2">
              <View className="bg-dark-lighter p-4 rounded-3xl border border-white/5">
                <Calendar size={20} color="#334cff" />
                <Text className="text-dark-lightest text-xs mt-2">Date souhaitée</Text>
                <Text className="text-white font-bold">{new Date(request.desiredDepartureTime).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</Text>
              </View>
            </View>
            <View className="w-1/2 p-2">
              <View className="bg-dark-lighter p-4 rounded-3xl border border-white/5">
                <Users size={20} color="#334cff" />
                <Text className="text-dark-lightest text-xs mt-2">Passagers</Text>
                <Text className="text-white font-bold">{request.seatsNeeded} {request.seatsNeeded > 1 ? 'personnes' : 'personne'}</Text>
              </View>
            </View>
          </View>

          {/* Offer Form */}
          <Text className="text-primary-400 font-bold uppercase tracking-widest text-xs mb-4 ml-1">Faire une offre</Text>
          
          <View className="space-y-6">
            <View>
              <Text className="text-dark-lightest mb-2 ml-1">Votre Prix (DH)</Text>
              <View className="bg-dark-lighter border border-dark-lightest/20 rounded-2xl flex-row items-center px-4 py-4">
                <DollarSign size={20} color="#334cff" />
                <TextInput
                  placeholder="Ex: 60"
                  placeholderTextColor="#64748b"
                  className="flex-1 text-white ml-3 font-bold"
                  keyboardType="numeric"
                  value={proposedPrice}
                  onChangeText={setProposedPrice}
                />
              </View>
            </View>

            <View className="flex-row space-x-4">
              <View className="flex-1">
                <Text className="text-dark-lightest mb-2 ml-1">Date</Text>
                <TouchableOpacity
                  onPress={() => setShowDatePicker(true)}
                  className="bg-dark-lighter border border-dark-lightest/20 rounded-2xl flex-row items-center px-4 py-4"
                >
                  <Calendar size={20} color="#334cff" />
                  <Text className="text-white ml-3">
                    {proposedDate.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
                  </Text>
                </TouchableOpacity>
              </View>
              <View className="flex-1">
                <Text className="text-dark-lightest mb-2 ml-1">Heure</Text>
                <TouchableOpacity
                  onPress={() => setShowTimePicker(true)}
                  className="bg-dark-lighter border border-dark-lightest/20 rounded-2xl flex-row items-center px-4 py-4"
                >
                  <Clock size={20} color="#334cff" />
                  <Text className="text-white ml-3">
                    {proposedDate.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {showDatePicker && (
              <DateTimePicker
                value={proposedDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                minimumDate={new Date()}
                onChange={(event, selectedDate) => {
                  setShowDatePicker(false);
                  if (selectedDate) {
                    const newDate = new Date(proposedDate);
                    newDate.setFullYear(selectedDate.getFullYear());
                    newDate.setMonth(selectedDate.getMonth());
                    newDate.setDate(selectedDate.getDate());
                    setProposedDate(newDate);
                  }
                }}
              />
            )}

            {showTimePicker && (
              <DateTimePicker
                value={proposedDate}
                mode="time"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(event, selectedTime) => {
                  setShowTimePicker(false);
                  if (selectedTime) {
                    const newDate = new Date(proposedDate);
                    newDate.setHours(selectedTime.getHours());
                    newDate.setMinutes(selectedTime.getMinutes());
                    setProposedDate(newDate);
                  }
                }}
              />
            )}

            <View>
              <Text className="text-dark-lightest mb-2 ml-1">Message (Optionnel)</Text>
              <View className="bg-dark-lighter border border-dark-lightest/20 rounded-2xl flex-row items-start px-4 py-4">
                <MessageSquare size={20} color="#64748b" style={{ marginTop: 2 }} />
                <TextInput
                  placeholder="Ex: Je peux vous prendre à l'heure indiquée..."
                  placeholderTextColor="#64748b"
                  className="flex-1 text-white ml-3 h-20 text-start"
                  multiline
                  value={message}
                  onChangeText={setMessage}
                />
              </View>
            </View>

            <TouchableOpacity
              onPress={handleSubmitOffer}
              disabled={loading}
              className={`bg-primary-500 py-5 rounded-2xl flex-row items-center justify-center mt-8 shadow-lg shadow-primary-500/30 ${loading ? 'opacity-70' : ''}`}
            >
              <Text className="text-white font-bold text-lg mr-2">
                {loading ? 'Envoi...' : 'Envoyer l\'offre'}
              </Text>
              {!loading && <Send size={20} color="white" />}
            </TouchableOpacity>
          </View>

          {/* Passenger Notes */}
          {request.notes && (
            <View className="mt-12">
              <Text className="text-primary-400 font-bold uppercase tracking-widest text-xs mb-4 ml-1">Notes du passager</Text>
              <View className="bg-dark-lighter p-6 rounded-3xl border border-white/5">
                <Text className="text-dark-lightest leading-6">{request.notes}</Text>
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
