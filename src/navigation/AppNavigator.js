import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useAuth } from '../context/AuthContext';
import { Home, Search, PlusSquare, User } from 'lucide-react-native';

// Screens
import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import HomeScreen from '../screens/HomeScreen';
import PublishTripScreen from '../screens/PublishTripScreen';
import RequestTripScreen from '../screens/RequestTripScreen';
import TripDetailsScreen from '../screens/TripDetailsScreen';
import MyBookingsScreen from '../screens/MyBookingsScreen';
import RideRequestDetailsScreen from '../screens/RideRequestDetailsScreen';
import ReceivedOffersScreen from '../screens/ReceivedOffersScreen';
import RideTrackingScreen from '../screens/RideTrackingScreen';
import ChatScreen from '../screens/ChatScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const AuthStack = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="Login" component={LoginScreen} />
    <Stack.Screen name="Register" component={RegisterScreen} />
  </Stack.Navigator>
);

const MainTabs = () => {
  const { user } = useAuth();
  return (
  <Tab.Navigator
    screenOptions={({ route }) => ({
      headerShown: false,
      tabBarStyle: {
        backgroundColor: '#1e293b', // dark-lighter
        borderTopWidth: 0,
        height: 70,
        paddingBottom: 12,
        paddingTop: 12,
      },
      tabBarActiveTintColor: '#334cff', // primary-500
      tabBarInactiveTintColor: '#64748b', // dark-lightest
      tabBarIcon: ({ color, size }) => {
        if (route.name === 'Home') return <Home size={size} color={color} />;
        if (route.name === 'Search') return <Search size={size} color={color} />;
        if (route.name === 'Publish') return <PlusSquare size={size} color={color} />;
        if (route.name === 'Request') return <PlusSquare size={size} color={color} />;
        if (route.name === 'Bookings') return <User size={size} color={color} />;
      },
    })}
  >
    <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'Accueil' }} />
    <Tab.Screen name="Search" component={HomeScreen} options={{ title: 'Chercher' }} />
    {user?.role === 'DRIVER' ? (
      <Tab.Screen name="Publish" component={PublishTripScreen} options={{ title: 'Publier' }} />
    ) : (
      <Tab.Screen name="Request" component={RequestTripScreen} options={{ title: 'Demander' }} />
    )}
    <Tab.Screen name="Bookings" component={MyBookingsScreen} options={{ title: 'Trajets' }} />
  </Tab.Navigator>
  );
};

export const AppNavigator = () => {
  const { token, loading } = useAuth();

  if (loading) return null; // Or a splash screen

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {token ? (
        <>
          <Stack.Screen name="Main" component={MainTabs} />
          <Stack.Screen name="TripDetails" component={TripDetailsScreen} />
          <Stack.Screen name="RideRequestDetails" component={RideRequestDetailsScreen} />
          <Stack.Screen name="ReceivedOffers" component={ReceivedOffersScreen} />
          <Stack.Screen name="RideTracking" component={RideTrackingScreen} />
          <Stack.Screen name="Chat" component={ChatScreen} />
        </>
      ) : (
        <Stack.Screen name="Auth" component={AuthStack} />
      )}
    </Stack.Navigator>
  );
};
