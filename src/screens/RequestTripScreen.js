import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, TextInput, ScrollView, Alert, Dimensions, Platform } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import * as Location from 'expo-location';
import DateTimePicker from '@react-native-community/datetimepicker';
import { MapPin, Calendar, Users, DollarSign, ArrowRight, Navigation, Clock, MessageSquare } from 'lucide-react-native';
import { apiClient } from '../api/apiClient';
import { useAuth } from '../context/AuthContext';

const { width, height } = Dimensions.get('window');

export default function RequestTripScreen({ navigation }) {
  const { user } = useAuth();
  const [region, setRegion] = useState({
    latitude: 33.23, // Default El Jadida
    longitude: -8.50,
    latitudeDelta: 0.0922,
    longitudeDelta: 0.0421,
  });

  const [departure, setDeparture] = useState(null);
  const [destination, setDestination] = useState(null);
  const [routeCoordinates, setRouteCoordinates] = useState([]);
  const [selecting, setSelecting] = useState('departure');

  const [date, setDate] = useState(new Date(Date.now() + 3600000)); // Default to 1 hour from now
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [budget, setBudget] = useState('');
  const [seats, setSeats] = useState('1');
  const [notes, setNotes] = useState('');
  const [step, setStep] = useState(1); // 1: Map, 2: Form
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission refusée', 'La localisation est nécessaire.');
        return;
      }
      let location = await Location.getCurrentPositionAsync({});
      setRegion({
        ...region,
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });
    })();
  }, []);

  useEffect(() => {
    if (departure && destination) {
      getRoute();
    }
  }, [departure, destination]);

  const getRoute = async () => {
    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${departure.longitude},${departure.latitude};${destination.longitude},${destination.latitude}?overview=full&geometries=geojson`;
      const response = await fetch(url);
      const data = await response.json();
      if (data.routes && data.routes.length > 0) {
        const coords = data.routes[0].geometry.coordinates.map(coord => ({
          latitude: coord[1],
          longitude: coord[0],
        }));
        setRouteCoordinates(coords);
      }
    } catch (error) {
      console.error('Error fetching route:', error);
    }
  };

  const handleMapPress = (e) => {
    const coords = e.nativeEvent.coordinate;
    if (selecting === 'departure') {
      setDeparture(coords);
      setSelecting('destination');
    } else {
      setDestination(coords);
    }
  };

  const resetForm = () => {
    setDeparture(null);
    setDestination(null);
    setRouteCoordinates([]);
    setSelecting('departure');
    setDate(new Date());
    setBudget('');
    setSeats('1');
    setNotes('');
    setStep(1);
  };

  const handleRequest = async () => {
    if (!budget || !departure || !destination) {
      Alert.alert('Champs manquants', 'Veuillez sélectionner les points sur la carte et un budget.');
      return;
    }

    setLoading(true);
    try {
      const depGeocode = await Location.reverseGeocodeAsync(departure);
      const destGeocode = await Location.reverseGeocodeAsync(destination);

      const depCity = depGeocode[0]?.city || depGeocode[0]?.region || "Ville inconnue";
      const depAddr = depGeocode[0]?.street ? `${depGeocode[0].street}, ${depGeocode[0].name || ''}` : "Adresse inconnue";

      const destCity = destGeocode[0]?.city || destGeocode[0]?.region || "Ville inconnue";
      const destAddr = destGeocode[0]?.street ? `${destGeocode[0].street}, ${destGeocode[0].name || ''}` : "Adresse inconnue";

      const formattedDate = date.getFullYear() + '-' +
        String(date.getMonth() + 1).padStart(2, '0') + '-' +
        String(date.getDate()).padStart(2, '0');

      const formattedTime = String(date.getHours()).padStart(2, '0') + ':' +
        String(date.getMinutes()).padStart(2, '0');

      // Backend RideRequestRequest fields
      const payload = {
        departureCity: depCity,
        departureAddress: depAddr,
        departureLat: departure.latitude,
        departureLng: departure.longitude,
        destinationCity: destCity,
        destinationAddress: destAddr,
        destinationLat: destination.latitude,
        destinationLng: destination.longitude,
        desiredDepartureTime: `${formattedDate}T${formattedTime}:00`,
        seatsNeeded: parseInt(seats),
        maxBudget: parseFloat(budget),
        notes: notes || `Demande de trajet de ${depCity} à ${destCity}`
      };

      console.log('Sending ride request:', payload);

      await apiClient.post('/api/trips/requests', payload, {
          headers: {
              'X-User-Id': user.id
          }
      });
      
      Alert.alert('Succès', 'Votre demande de trajet a été publiée !');
      resetForm();
      navigation.navigate('Home');
    } catch (error) {
      console.error('Failed to request trip:', error.response?.data || error.message);
      Alert.alert('Erreur', "Impossible de publier la demande.");
    } finally {
      setLoading(false);
    }
  };

  if (step === 1) {
    return (
      <View className="flex-1 bg-dark">
        <MapView
          className="flex-1"
          region={region}
          onPress={handleMapPress}
          initialRegion={region}
        >
          {departure && <Marker coordinate={departure} title="Départ" pinColor="#10b981" />}
          {destination && <Marker coordinate={destination} title="Arrivée" pinColor="#ef4444" />}
          {routeCoordinates.length > 0 && (
            <Polyline coordinates={routeCoordinates} strokeColor="#334cff" strokeWidth={4} />
          )}
        </MapView>

        <View className="absolute top-12 left-4 right-4">
          <View className="bg-dark/90 p-4 rounded-3xl border border-white/10 shadow-2xl">
            <Text className="text-white text-center font-bold mb-3">
              {selecting === 'departure' ? ' Où souhaitez-vous partir ?' : ' Quelle est votre destination ?'}
            </Text>
            <View className="flex-row space-x-2">
              <TouchableOpacity
                onPress={() => setSelecting('departure')}
                className={`flex-1 flex-row items-center justify-center py-3 rounded-2xl ${selecting === 'departure' ? 'bg-primary-500' : 'bg-white/5'}`}
              >
                <MapPin size={16} color={selecting === 'departure' ? 'white' : '#64748b'} />
                <Text className={`ml-2 font-bold ${selecting === 'departure' ? 'text-white' : 'text-dark-lightest'}`}>Départ</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setSelecting('destination')}
                className={`flex-1 flex-row items-center justify-center py-3 rounded-2xl ${selecting === 'destination' ? 'bg-primary-500' : 'bg-white/5'}`}
              >
                <Navigation size={16} color={selecting === 'destination' ? 'white' : '#64748b'} />
                <Text className={`ml-2 font-bold ${selecting === 'destination' ? 'text-white' : 'text-dark-lightest'}`}>Arrivée</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {departure && destination && (
          <View className="absolute bottom-10 left-6 right-6">
            <TouchableOpacity
              onPress={() => setStep(2)}
              className="bg-primary-500 py-5 rounded-2xl flex-row items-center justify-center shadow-2xl shadow-primary-500/50"
            >
              <Text className="text-white font-bold text-lg mr-2">Suivant : Détails de la demande</Text>
              <ArrowRight size={20} color="white" />
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }

  return (
    <View className="flex-1 bg-dark px-6 pt-16">
      <View className="flex-row items-center mb-8">
        <TouchableOpacity onPress={() => setStep(1)} className="bg-white/10 p-2 rounded-xl mr-4">
          <ArrowRight size={24} color="white" style={{ transform: [{ rotate: '180deg' }] }} />
        </TouchableOpacity>
        <Text className="text-white text-3xl font-bold">Ma Demande</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <View className="bg-primary-500/10 p-4 rounded-3xl border border-primary-500/20 mb-8">
          <Text className="text-primary-400 font-medium text-center">Indiquez vos préférences pour que les conducteurs puissent vous trouver.</Text>
        </View>

        <View className="space-y-6">
          <View>
            <Text className="text-dark-lightest mb-2 ml-1">Date souhaitée</Text>
            <TouchableOpacity
              onPress={() => setShowDatePicker(true)}
              className="bg-dark-lighter border border-dark-lightest/20 rounded-2xl flex-row items-center px-4 py-4"
            >
              <Calendar size={20} color="#64748b" />
              <Text className="flex-1 text-white ml-3">
                {date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}
              </Text>
            </TouchableOpacity>
            {showDatePicker && (
              <DateTimePicker
                value={date}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                minimumDate={new Date()}
                onChange={(event, selectedDate) => {
                  setShowDatePicker(false);
                  if (selectedDate) {
                    const newDate = new Date(date);
                    newDate.setFullYear(selectedDate.getFullYear());
                    newDate.setMonth(selectedDate.getMonth());
                    newDate.setDate(selectedDate.getDate());
                    setDate(newDate);
                  }
                }}
              />
            )}
          </View>

          <View>
            <Text className="text-dark-lightest mb-2 ml-1">Heure souhaitée</Text>
            <TouchableOpacity
              onPress={() => setShowTimePicker(true)}
              className="bg-dark-lighter border border-dark-lightest/20 rounded-2xl flex-row items-center px-4 py-4"
            >
              <Clock size={20} color="#64748b" />
              <Text className="flex-1 text-white ml-3">
                {date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </TouchableOpacity>
            {showTimePicker && (
              <DateTimePicker
                value={date}
                mode="time"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(event, selectedTime) => {
                  setShowTimePicker(false);
                  if (selectedTime) {
                    const newDate = new Date(date);
                    newDate.setHours(selectedTime.getHours());
                    newDate.setMinutes(selectedTime.getMinutes());
                    setDate(newDate);
                  }
                }}
              />
            )}
          </View>

          <View className="flex-row space-x-4">
            <View className="flex-1">
              <Text className="text-dark-lightest mb-2 ml-1">Budget Max (DH)</Text>
              <View className="bg-dark-lighter border border-dark-lightest/20 rounded-2xl flex-row items-center px-4 py-4">
                <DollarSign size={20} color="#64748b" />
                <TextInput
                  placeholder="50"
                  placeholderTextColor="#64748b"
                  className="flex-1 text-white ml-3"
                  keyboardType="numeric"
                  value={budget}
                  onChangeText={setBudget}
                />
              </View>
            </View>
            <View className="flex-1">
              <Text className="text-dark-lightest mb-2 ml-1">Passagers</Text>
              <View className="bg-dark-lighter border border-dark-lightest/20 rounded-2xl flex-row items-center px-4 py-4">
                <Users size={20} color="#64748b" />
                <TextInput
                  placeholder="1"
                  placeholderTextColor="#64748b"
                  className="flex-1 text-white ml-3"
                  keyboardType="numeric"
                  value={seats}
                  onChangeText={setSeats}
                />
              </View>
            </View>
          </View>

          <View>
            <Text className="text-dark-lightest mb-2 ml-1">Notes (Optionnel)</Text>
            <View className="bg-dark-lighter border border-dark-lightest/20 rounded-2xl flex-row items-start px-4 py-4">
              <MessageSquare size={20} color="#64748b" style={{ marginTop: 2 }} />
              <TextInput
                placeholder="Ex: J'ai une grosse valise..."
                placeholderTextColor="#64748b"
                className="flex-1 text-white ml-3 h-20 text-start"
                multiline
                value={notes}
                onChangeText={setNotes}
              />
            </View>
          </View>

          <TouchableOpacity
            onPress={handleRequest}
            disabled={loading}
            className={`bg-primary-500 py-5 rounded-2xl flex-row items-center justify-center mt-8 mb-10 shadow-lg shadow-primary-500/30 ${loading ? 'opacity-70' : ''}`}
          >
            <Text className="text-white font-bold text-lg mr-2">
              {loading ? 'Publication...' : 'Publier ma demande'}
            </Text>
            {!loading && <ArrowRight size={20} color="white" />}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}
