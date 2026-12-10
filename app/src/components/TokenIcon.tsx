import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { alpha, colors } from '../theme';
import { T } from './T';

/** Coin logo (from CoinGecko image URL) with a monogram fallback, ringed in the level color. */
export function TokenIcon({ uri, symbol, color, size = 40 }: { uri: string | null; symbol: string | null; color: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const letters = (symbol ?? '?').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || '?';
  return (
    <View style={[styles.wrap, { width: size, height: size, borderRadius: size / 2, borderColor: alpha(color, 0.8) }]}>
      {uri && !failed ? (
        <Image
          source={{ uri }}
          style={{ width: size - 6, height: size - 6, borderRadius: (size - 6) / 2 }}
          onError={() => setFailed(true)}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <T variant="monoSmall" weight="bold" latin color={color} style={{ fontSize: size * 0.32 }}>
          {letters}
        </T>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.panelHi },
});
