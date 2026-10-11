import { useLocalSearchParams } from 'expo-router';
import { CardEditor } from '@/components/card-editor';

export default function NewCardScreen() {
  const { boardId, columnId } = useLocalSearchParams<{ boardId: string; columnId: string }>();
  return <CardEditor boardId={boardId} initialColumnId={columnId} />;
}
