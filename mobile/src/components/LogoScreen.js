import { useEffect, useRef } from 'react';
import { Animated, Image, StyleSheet } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { colors } from '../lib/theme';

const HOLD_MS = 1100; // how long the logo stays fully visible
const FADE_MS = 400; // how long the gentle fade-out takes (about 1.5 seconds in total)

// A white screen with the Berry Hub logo, shown when the app starts, then faded out
// to reveal the app underneath (which has been loading in the background meanwhile).
//
// In a real build it takes over from the native splash screen without a visible jump:
// same image, same size (220, matching "imageWidth" in app.json), same white background.
// Expo Go doesn't show our native splash, so in Expo Go this is the logo screen you see.
export function LogoScreen({ onDone }) {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Our logo is on screen now, so the native splash can step aside.
    SplashScreen.hide();

    const animation = Animated.sequence([
      Animated.delay(HOLD_MS),
      Animated.timing(opacity, { toValue: 0, duration: FADE_MS, useNativeDriver: true }),
    ]);
    animation.start(({ finished }) => {
      if (finished) onDone();
    });
    return () => animation.stop();
  }, [opacity, onDone]);

  return (
    <Animated.View style={[styles.container, { opacity }]}>
      <Image
        source={require('../../assets/images/berryhub-icon.png')}
        style={styles.logo}
        resizeMode="contain"
        accessibilityLabel="Berry Hub"
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: { width: 220, height: 220 },
});
