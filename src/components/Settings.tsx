import {ListItem, makeStyles} from '@rneui/themed';
import {useContext, useEffect, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {View} from 'react-native';

import {SettingsScreenProps} from '../types/screens';
import {ActionKind} from '../types/state';
import {StateContext} from './contexts/GlobalStateContext';

/**
 * The root screen in the Search section
 */
export const SettingsScreen = ({}: SettingsScreenProps) => {
  const {t} = useTranslation();
  const {globalState, dispatch} = useContext(StateContext);

  const styles = useStyles();

  const [selectedThemeIndex, setSelectedThemeIndex] = useState(
    globalState.settings.theme,
  );

  useEffect(() => {
    setSelectedThemeIndex(globalState.settings.theme);
  }, [globalState]);

  return (
    <View testID={'Screen:Settings'} style={styles.container}>
      <ListItem key={'settings_theme'} bottomDivider>
        <ListItem.Content>
          <ListItem.Title>{t('THEME')}</ListItem.Title>
        </ListItem.Content>
        <ListItem.ButtonGroup
          buttons={[t('THEME_AUTO'), t('THEME_LIGHT'), t('THEME_DARK')]}
          buttonStyle={styles.buttonGroup}
          selectedIndex={selectedThemeIndex}
          onPress={index => {
            dispatch({
              kind: ActionKind.ThemeSelected,
              payload: {theme: index},
            });
            setSelectedThemeIndex(index);
          }}
        />
      </ListItem>
    </View>
  );
};

const useStyles = makeStyles(theme => ({
  container: {
    backgroundColor: theme.colors.white,
    paddingHorizontal: 10,
    flex: 1,
  },
  buttonGroup: {},
}));
