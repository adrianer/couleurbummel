import type {ThemeMode} from '@rneui/themed';
import {Appearance, useColorScheme} from 'react-native';

import constants from '../constants';
import {Theme} from '../types/state';

/**
 * Resolves the selected theme setting against the current Android system mode.
 */
export const useAppThemeMode = (selectedTheme: Theme): ThemeMode => {
  const deviceColourScheme = useColorScheme() ?? Appearance.getColorScheme();

  if (selectedTheme === Theme.Dark) {
    return 'dark';
  }
  if (selectedTheme === Theme.Light) {
    return 'light';
  }

  if (deviceColourScheme === 'dark') {
    return 'dark';
  }
  if (deviceColourScheme === 'light') {
    return 'light';
  }

  return constants.defaultTheme;
};
