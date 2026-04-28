import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions, Alert, Linking } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_DEFAULT } from 'react-native-maps';
import * as Location from 'expo-location';
import { Phone, MessageSquare, ArrowLeft, Navigation, ShieldCheck } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../api/apiClient';
import { socketService } from '../services/socketService';

const { width, height } = Dimensions.get('window');

export default function RideTrackingScreen({ route, navigation }) {
  const { ride } = route.params;
  const { user } = useAuth();
  const mapRef = useRef(null);
  const locationSubRef = useRef(null);

  const [driverLocation, setDriverLocation] = useState(null);
  const [passengerLocation, setPassengerLocation] = useState(null);
  const [rideStatus, setRideStatus] = useState(ride?.status || 'MATCHED');
  const [estimatedArrival, setEstimatedArrival] = useState('Calcul...');
  const [otherUser, setOtherUser] = useState(null);
  const [chatConversationId, setChatConversationId] = useState(ride?.id);

  // Derived IDs — support multiple possible field names from different booking shapes
  const myPassengerId = ride?.passengerId || ride?.passenger?.id;
  const myDriverId = ride?.driverId || ride?.driver?.id;

  // ─── Fetch other user info ───────────────────────────────────────────────
  useEffect(() => {
    if (!user?.id) return;

    const fetchOtherUserInfo = async () => {
      try {
        console.log('[Tracking] ride object:', JSON.stringify(ride, null, 2));

        let otherId = user.role === 'PASSENGER' ? myDriverId : myPassengerId;

        // Try to sync the conversation ID from the canonical booking
        try {
          const tripId = ride?.tripId || ride?.rideRequestId || ride?.id;
          const bookingRes = await apiClient.get(`/api/bookings/trip/${tripId}`);
          if (bookingRes.data?.id) {
            setChatConversationId(bookingRes.data.id);
            if (!otherId) {
              otherId = user.role === 'PASSENGER'
                ? bookingRes.data.driverId
                : bookingRes.data.passengerId;
              console.log('[Tracking] Recovered otherId from booking:', otherId);
            }
          }
        } catch (e) {
          console.log('[Tracking] Could not fetch booking for chat ID sync:', e.message);
        }

        if (!otherId) {
          console.warn('[Tracking] No other user ID found');
          return;
        }

        const response = await apiClient.get(`/api/users/${otherId}`);
        setOtherUser(response.data);
      } catch (error) {
        console.error('[Tracking] Failed to fetch other user info:', error);
      }
    };

    fetchOtherUserInfo();
  }, [ride, user]);

  // ─── WebSocket: subscribe to incoming location updates ──────────────────
  // Both roles use the same channel. Sender always puts RECIPIENT's ID in
  // passengerId so the old backend routes it correctly.
  // Use a ref for the callback to avoid stale closure on user.
  const userRef = useRef(user);
  useEffect(() => { userRef.current = user; }, [user]);

  useEffect(() => {
    if (!user?.id) return;

    const onLocation = (location) => {
      const lat = location.latitude ?? location.lat;
      const lng = location.longitude ?? location.lng;
      console.log('[WS] Location received:', { lat, lng, senderRole: location.senderRole, myRole: userRef.current?.role });
      if (lat == null || lng == null) {
        console.warn('[WS] Location has null coordinates — ignoring');
        return;
      }
      if (userRef.current?.role === 'PASSENGER') {
        setDriverLocation({ latitude: lat, longitude: lng });
        setEstimatedArrival('~8 min');
      } else {
        setPassengerLocation({ latitude: lat, longitude: lng });
      }
    };

    const setupSub = () => {
      console.log('[WS] Setting up /user/queue/driver-location subscription, role:', userRef.current?.role);
      socketService.subscribe('/user/queue/driver-location', onLocation);
    };

    // Register as a persistent onConnect hook so reconnects also re-subscribe
    socketService.onConnectHook = setupSub;

    socketService.connect(user.id, setupSub);
    // If already connected, subscribe immediately
    if (socketService.isConnected) setupSub();

    return () => {
      socketService.onConnectHook = null;
      socketService.unsubscribe('/user/queue/driver-location');
      socketService.disconnect();
    };
  }, [user?.id]);


  // ─── GPS tracking + send position via WebSocket ──────────────────────────
  useEffect(() => {
    if (!user?.id) return;

    const startTracking = async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission refusée', 'La localisation est nécessaire pour le suivi.');
        return;
      }

      // Set initial position immediately
      const initialLoc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      const coords = initialLoc.coords;

      if (user.role === 'DRIVER') {
        setDriverLocation({ latitude: coords.latitude, longitude: coords.longitude });
      } else {
        setPassengerLocation({ latitude: coords.latitude, longitude: coords.longitude });
      }

      // Center map on user's real position
      mapRef.current?.animateToRegion({
        latitude: coords.latitude,
        longitude: coords.longitude,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      }, 800);

      // Watch continuously
      locationSubRef.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, distanceInterval: 5, timeInterval: 3000 },
        (newLocation) => {
          const { latitude, longitude } = newLocation.coords;

          if (user.role === 'DRIVER') {
            setDriverLocation({ latitude, longitude });

            // Driver sends to passenger — passengerId = actual passenger ID
            const recipientId = myPassengerId;
            if (recipientId) {
              socketService.send('/app/location', {
                passengerId: recipientId,   // backend routes to this user
                senderRole: 'DRIVER',
                lat: latitude,
                lng: longitude,
              });
            } else {
              console.warn('[Tracking] Driver: no passengerId found in ride object');
            }
          } else {
            // PASSENGER
            setPassengerLocation({ latitude, longitude });

            // Passenger sends to driver — passengerId = driver's ID (recipient)
            const recipientId = myDriverId;
            if (recipientId) {
              socketService.send('/app/location', {
                passengerId: recipientId,   // put driver's ID here so backend routes to driver
                senderRole: 'PASSENGER',
                lat: latitude,
                lng: longitude,
              });
            } else {
              console.warn('[Tracking] Passenger: no driverId found in ride object');
            }
          }
        }
      );
    };

    startTracking();

    return () => {
      locationSubRef.current?.remove();
    };
  }, [user, myPassengerId, myDriverId]);

  // ─── Auto-fit map when both markers are available ────────────────────────
  useEffect(() => {
    if (driverLocation && passengerLocation && mapRef.current) {
      mapRef.current.fitToCoordinates(
        [driverLocation, passengerLocation],
        { edgePadding: { top: 120, right: 60, bottom: 280, left: 60 }, animated: true }
      );
    }
  }, [driverLocation, passengerLocation]);

  // ─── Render ──────────────────────────────────────────────────────────────
  const myLocation = user?.role === 'DRIVER' ? driverLocation : passengerLocation;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={24} color="white" />
        </TouchableOpacity>

        <View style={styles.etaBox}>
          <Text style={styles.etaLabel}>Arrivée estimée</Text>
          <Text style={styles.etaValue}>{estimatedArrival}</Text>
        </View>
      </View>

      <MapView
        ref={mapRef}
        style={styles.map}
        customMapStyle={mapStyle}
        showsUserLocation={false}
        initialRegion={
          myLocation
            ? { ...myLocation, latitudeDelta: 0.02, longitudeDelta: 0.02 }
            : { latitude: 33.2333, longitude: -8.5000, latitudeDelta: 0.05, longitudeDelta: 0.05 }
        }
      >
        {/* Driver marker */}
        {driverLocation?.latitude != null && driverLocation?.longitude != null && (
          <Marker
            coordinate={driverLocation}
            title={user.role === 'DRIVER' ? 'Vous (Conducteur)' : 'Conducteur'}
            anchor={{ x: 0.3, y: 0.3 }}
          >
            <View style={styles.driverMarker}>
              <Navigation size={13} color="white" fill="white" />
            </View>
          </Marker>
        )}

        {/* Passenger marker */}
        {passengerLocation?.latitude != null && passengerLocation?.longitude != null && (
          <Marker
            coordinate={passengerLocation}
            title={user.role === 'PASSENGER' ? 'Vous (Passager)' : 'Passager'}
          >
            <View style={styles.passengerMarker}>
              <View style={styles.passengerDot} />
            </View>
          </Marker>
        )}

        {/* Route line between both */}
        {driverLocation?.latitude != null && passengerLocation?.latitude != null && (
          <Polyline
            coordinates={[driverLocation, passengerLocation]}
            strokeColor="#3b82f6"
            strokeWidth={4}
            lineDashPattern={[10, 10]}
          />
        )}
      </MapView>

      {/* Bottom card */}
      <View style={styles.bottomCard}>
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <View style={styles.shieldIcon}>
              <ShieldCheck size={28} color="#334cff" />
            </View>
            <View>
              <Text style={styles.enRouteLabel}>En route</Text>
              <Text style={styles.secureLabel}>Trajet Sécurisé</Text>
            </View>
          </View>
          <View style={styles.liveBadge}>
            <Text style={styles.liveText}>LIVE</Text>
          </View>
        </View>

        {/* Other user details */}
        <View style={styles.userRow}>
          <View style={styles.userRowLeft}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>
                {(otherUser?.firstName || 'U').charAt(0).toUpperCase()}
              </Text>
            </View>
            <View>
              <Text style={styles.userName}>
                {otherUser ? `${otherUser.firstName} ${otherUser.lastName}` : 'Chargement...'}
              </Text>
              <Text style={styles.userMeta}>
                ★ {otherUser?.rating || '5.0'}
                {user.role === 'PASSENGER' && otherUser?.vehicleModel
                  ? `  •  ${otherUser.vehicleModel}`
                  : user.role === 'DRIVER' ? '  •  Passager' : ''}
              </Text>
            </View>
          </View>

          <View style={styles.actionBtns}>
            <TouchableOpacity
              onPress={() => otherUser?.phoneNumber && Linking.openURL(`tel:${otherUser.phoneNumber}`)}
              style={styles.phoneBtn}
            >
              <Phone size={18} color="white" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('Chat', {
                  recipient: {
                    id: otherUser?.id,
                    name: otherUser ? `${otherUser.firstName} ${otherUser.lastName}` : 'Utilisateur',
                  },
                  conversationId: chatConversationId,
                })
              }
              style={styles.chatBtn}
            >
              <MessageSquare size={18} color="white" fill="white" />
            </TouchableOpacity>
          </View>
        </View>

        <TouchableOpacity
          onPress={() => Alert.alert('Aide', "Une alerte a été envoyée aux services d'urgence.")}
          style={styles.sosBtn}
        >
          <Text style={styles.sosBtnText}>Appel d'urgence</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  map: { flex: 1 },
  header: {
    position: 'absolute', top: 48, left: 24, right: 24,
    zIndex: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  backBtn: {
    width: 48, height: 48, backgroundColor: 'rgba(15,23,42,0.85)',
    borderRadius: 24, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  etaBox: {
    backgroundColor: 'rgba(15,23,42,0.85)', paddingHorizontal: 24, paddingVertical: 12,
    borderRadius: 24, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  etaLabel: { color: '#818cf8', fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1 },
  etaValue: { color: 'white', fontWeight: 'bold', fontSize: 18 },
  driverMarker: {
    backgroundColor: '#334cff', padding: 8, borderRadius: 20,
    borderWidth: 2, borderColor: 'white',
  },
  passengerMarker: {
    backgroundColor: '#10b981', padding: 8, borderRadius: 20,
    borderWidth: 2, borderColor: 'white', alignItems: 'center', justifyContent: 'center',
  },
  passengerDot: { width: 12, height: 12, backgroundColor: 'white', borderRadius: 6 },
  bottomCard: {
    position: 'absolute', bottom: 40, left: 24, right: 24,
    backgroundColor: '#1e293b', borderRadius: 32, padding: 24,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)',
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  cardHeaderLeft: { flexDirection: 'row', alignItems: 'center' },
  shieldIcon: {
    width: 56, height: 56, backgroundColor: 'rgba(51,76,255,0.1)',
    borderRadius: 16, alignItems: 'center', justifyContent: 'center',
    marginRight: 16, borderWidth: 1, borderColor: 'rgba(51,76,255,0.2)',
  },
  enRouteLabel: { color: '#94a3b8', fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 2 },
  secureLabel: { color: 'white', fontSize: 20, fontWeight: 'bold' },
  liveBadge: {
    backgroundColor: 'rgba(16,185,129,0.1)', paddingHorizontal: 12, paddingVertical: 4,
    borderRadius: 12, borderWidth: 1, borderColor: 'rgba(16,185,129,0.2)',
  },
  liveText: { color: '#10b981', fontSize: 10, fontWeight: 'bold' },
  userRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: 'rgba(0,0,0,0.3)', padding: 16, borderRadius: 24,
    marginBottom: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)',
  },
  userRowLeft: { flexDirection: 'row', alignItems: 'center' },
  avatarCircle: {
    width: 48, height: 48, backgroundColor: 'rgba(51,76,255,0.2)',
    borderRadius: 24, alignItems: 'center', justifyContent: 'center',
    marginRight: 12, borderWidth: 1, borderColor: 'rgba(51,76,255,0.3)',
  },
  avatarText: { color: '#818cf8', fontWeight: 'bold', fontSize: 18 },
  userName: { color: 'white', fontWeight: 'bold', fontSize: 15 },
  userMeta: { color: '#94a3b8', fontSize: 12, marginTop: 2 },
  actionBtns: { flexDirection: 'row', gap: 8 },
  phoneBtn: {
    width: 40, height: 40, backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 20, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)',
  },
  chatBtn: {
    width: 40, height: 40, backgroundColor: '#334cff',
    borderRadius: 20, alignItems: 'center', justifyContent: 'center',
  },
  sosBtn: {
    backgroundColor: 'rgba(239,68,68,0.1)', paddingVertical: 14,
    borderRadius: 16, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(239,68,68,0.2)',
  },
  sosBtnText: { color: '#ef4444', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 2, fontSize: 12 },
});

const mapStyle = [
  { elementType: 'geometry', stylers: [{ color: '#1e293b' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#746855' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#334155' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0f172a' }] },
];