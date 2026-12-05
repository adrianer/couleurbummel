import {Button, Icon, makeStyles} from '@rneui/themed';
import React from 'react';
import {Linking} from 'react-native';

import constants from '../../constants';
import log from '../../log';

const ISSUES_URL = 'https://github.com/adrianer/couleurbummel/issues';

/**
 * A button with an icon to report a change request for a database entry
 */
export const RequestChangeButton = () => {
  const styles = useStyles();

  return (
    <Button
      buttonStyle={styles.button}
      icon={<Icon name={constants.icons.explore.requestChange} />}
      onPress={() => {
        Linking.openURL(ISSUES_URL).catch(e =>
          log.error('Error opening issues page', e),
        );
      }}
    />
  );
};

const useStyles = makeStyles(() => ({
  button: {
    backgroundColor: 'transparent',
  },
}));
