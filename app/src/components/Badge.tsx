import React from 'react';
import { StyleSheet, View } from 'react-native';
import { alpha } from '../theme';
import { T } from './T';

export function Badge({ label, color }: { label: string; color: string }) {
  return (
    <View style={[styles.b, { borderColor: color, backgroundColor: alpha(color, 0.12), shadowColor: color }]}>
      <T variant="label" color={color}>
        {label}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  b: { borderWidth: 1, borderRadius: 4, paddingHorizontal: 7, paddingVertical: 2, alignSelf: 'flex-start', elevation: 2 },
});
