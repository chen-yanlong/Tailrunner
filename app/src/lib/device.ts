import { Platform } from 'react-native';

export function deviceModel(): string {
  const c = Platform.constants as unknown as { Model?: string; Brand?: string; Manufacturer?: string };
  return c?.Model ?? '';
}

export function isSeekerModel(model: string | null | undefined): boolean {
  return !!model && model.toLowerCase().includes('seeker');
}

export function isSeekerDevice(): boolean {
  return Platform.OS === 'android' && isSeekerModel(deviceModel());
}
