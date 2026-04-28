import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, TextInput, ScrollView, Alert, Dimensions, Platform } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import * as Location from 'expo-location';
import DateTimePicker from '@react-native-community/datetimepicker';
import { MapPin, Calendar, Users, DollarSign, ArrowRight, Navigation, Clock } from 'lucide-react-native';
import { apiClient } from '../api/apiClient';
import { useAuth } from '../context/AuthContext';

const { width, height } = Dimensions.get('window');

export default function PublishTripScreen({ navigation }) {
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
  const [price, setPrice] = useState('');
  const [seats, setSeats] = useState('3');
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
    const unsubscribe = navigation.addListener('focus', () => {
      // Optionnel: reset form when focusing? 
      // Si l'utilisateur revient après avoir publié, le resetForm() a déjà été appelé.
      // Mais s'il revient après avoir quitté sans publier, on peut vouloir garder l'état ou pas.
      // Pour l'instant on se fie au resetForm après succès.
    });
    return unsubscribe;
  }, [navigation]);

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
    setPrice('');
    setSeats('3');
    setStep(1);
  };

  const handlePublish = async () => {
    if (!price || !departure || !destination) {
      Alert.alert('Champs manquants', 'Veuillez sélectionner les points sur la carte et un prix.');
      return;
    }

    setLoading(true);
    try {
      // Reverse geocoding to get city and address names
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

      // The backend TripOfferRequest expects these specific fields
      const payload = {
        departureCity: depCity,
        departureAddress: depAddr,
        departureLat: departure.latitude,
        departureLng: departure.longitude,
        destinationCity: destCity,
        destinationAddress: destAddr,
        destinationLat: destination.latitude,
        destinationLng: destination.longitude,
        departureTime: `${formattedDate}T${formattedTime}:00`,
        availableSeats: parseInt(seats),
        pricePerSeat: parseFloat(price),
        isPriceNegotiable: true,
        description: `Trajet de ${depCity} à ${destCity}`
      };

      console.log('Sending payload:', payload);

      await apiClient.post('/api/trips/offers', payload);
      Alert.alert('Succès', 'Trajet publié avec succès !');
      resetForm();
      navigation.navigate('Home');
    } catch (error) {
      console.error('Failed to publish trip:', error.response?.data || error.message);
      const errorMessage = error.response?.status === 503
        ? "Le service de trajet est indisponible (503). Vérifiez s'il y a un conflit de port sur 8082."
        : "Impossible de publier le trajet.";
      Alert.alert('Erreur', errorMessage);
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

        {/* Selection Interface */}
        <View className="absolute top-12 left-4 right-4">
          <View className="bg-dark/90 p-4 rounded-3xl border border-white/10 shadow-2xl">
            <Text className="text-white text-center font-bold mb-3">
              {selecting === 'departure' ? ' Choisissez le point de départ' : ' Choisissez la destination'}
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

        {/* Action Button */}
        {departure && destination && (
          <View className="absolute bottom-10 left-6 right-6">
            <TouchableOpacity
              onPress={() => setStep(2)}
              className="bg-primary-500 py-5 rounded-2xl flex-row items-center justify-center shadow-2xl shadow-primary-500/50"
            >
              <Text className="text-white font-bold text-lg mr-2">Suivant : Détails du trajet</Text>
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
        <Text className="text-white text-3xl font-bold">Détails</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <View className="bg-primary-500/10 p-4 rounded-3xl border border-primary-500/20 mb-8">
          <View className="flex-row items-center mb-2">
            <View className="w-2 h-2 rounded-full bg-emerald-500 mr-3" />
            <Text className="text-white/70">Départ sélectionné</Text>
          </View>
          <View className="flex-row items-center">
            <View className="w-2 h-2 rounded-full bg-red-500 mr-3" />
            <Text className="text-white/70">Destination sélectionnée</Text>
          </View>
        </View>

        <View className="space-y-6">
          <View>
            <Text className="text-dark-lightest mb-2 ml-1">Date du voyage</Text>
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
            <Text className="text-dark-lightest mb-2 ml-1">Heure de départ</Text>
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
              <Text className="text-dark-lightest mb-2 ml-1">Prix (DH)</Text>
              <View className="bg-dark-lighter border border-dark-lightest/20 rounded-2xl flex-row items-center px-4 py-4">
                <DollarSign size={20} color="#64748b" />
                <TextInput
                  placeholder="50"
                  placeholderTextColor="#64748b"
                  className="flex-1 text-white ml-3"
                  keyboardType="numeric"
                  value={price}
                  onChangeText={setPrice}
                />
              </View>
            </View>
            <View className="flex-1">
              <Text className="text-dark-lightest mb-2 ml-1">Places</Text>
              <View className="bg-dark-lighter border border-dark-lightest/20 rounded-2xl flex-row items-center px-4 py-4">
                <Users size={20} color="#64748b" />
                <TextInput
                  placeholder="3"
                  placeholderTextColor="#64748b"
                  className="flex-1 text-white ml-3"
                  keyboardType="numeric"
                  value={seats}
                  onChangeText={setSeats}
                />
              </View>
            </View>
          </View>

          <TouchableOpacity
            onPress={handlePublish}
            disabled={loading}
            className={`bg-primary-500 py-5 rounded-2xl flex-row items-center justify-center mt-8 mb-10 shadow-lg shadow-primary-500/30 ${loading ? 'opacity-70' : ''}`}
          >
            <Text className="text-white font-bold text-lg mr-2">
              {loading ? 'Publication...' : 'Confirmer et Publier'}
            </Text>
            {!loading && <ArrowRight size={20} color="white" />}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}
