import { Alert } from 'react-native';

export function confirmDelete(title: string, message: string, remove: () => void) {
  Alert.alert(title, message, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: remove }]);
}
