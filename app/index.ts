// Polyfills must load before anything that touches crypto / Buffer (MWA, tweetnacl).
import './src/polyfills';
import 'expo-router/entry';
