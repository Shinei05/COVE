import { useLocalSearchParams } from 'expo-router';
import { CardEditor } from '@/components/card-editor';

export default function EditCardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CardEditor cardId={id} />;
}
