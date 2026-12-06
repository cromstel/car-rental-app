import { useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ErrorState, LoadingState } from '@/components/ui/screen-state';
import { TextField } from '@/components/ui/text-field';
import { useTheme } from '@/hooks/use-theme';
import { useConversation, useConversations, useSendChatMessage } from '@/hooks/use-api';
import { dateTime } from '@/lib/format';

/**
 * AI support chat — PRD §6.16.
 *
 * **The server is the source of truth for message history.** The web widget
 * (src/components/support/chat-widget.tsx) keeps a local `messages` array and
 * renders `messages.length > 0 ? messages : query.data`, which means that
 * once you send a single message the local array permanently shadows the
 * persisted history — reopen the thread and everything before it is gone.
 * That bug is survivable on a web page nobody reloads mid-conversation; on a
 * phone, backgrounding and returning is the normal way the app is used, so
 * it is not ported here.
 *
 * The only local state is the message currently in flight, derived from the
 * mutation itself and discarded the moment the refetch lands — so there is
 * no second copy of history that can drift.
 *
 * There is no POST on /api/support/conversations: `POST /api/support/chat`
 * both creates a thread (when `conversationId` is omitted) and appends to
 * one. A new conversation is therefore started by sending, then adopting the
 * id the server hands back.
 */

export const ChatScreen = () => {
  const theme = useTheme();
  const conversations = useConversations();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [starting, setStarting] = useState(false);

  const sendMessage = useSendChatMessage();

  // Default to the most recent thread (the list is ordered by updatedAt),
  // but never override an explicit choice or a deliberate "new conversation".
  const activeId = selectedId ?? (starting ? null : (conversations.data?.[0]?.id ?? null));
  const conversation = useConversation(activeId);

  const messages = useMemo(() => conversation.data?.messages ?? [], [conversation.data]);

  const send = () => {
    const content = draft.trim();
    if (!content) return;
    sendMessage.mutate(
      { content, ...(activeId ? { conversationId: activeId } : {}) },
      {
        onSuccess: (data) => {
          setDraft('');
          setStarting(false);
          setSelectedId(data.conversationId);
        },
      },
    );
  };

  if (conversations.isLoading) return <LoadingState label="Loading support…" />;
  if (conversations.isError) {
    return (
      <ErrorState
        message={(conversations.error as Error).message}
        onRetry={() => conversations.refetch()}
      />
    );
  }

  const threads = conversations.data ?? [];
  const pendingText = sendMessage.isPending ? sendMessage.variables?.content : null;

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      <View style={styles.header}>
        <ThemedText type="title">Support</ThemedText>
        {threads.length > 1 || activeId ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setStarting(true);
              setSelectedId(null);
            }}
          >
            <ThemedText type="small" style={{ color: theme.primary }}>
              New conversation
            </ThemedText>
          </Pressable>
        ) : null}
      </View>

      {threads.length > 1 ? (
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.threadRow}
          data={threads}
          keyExtractor={(thread) => thread.id}
          renderItem={({ item }) => {
            const selected = item.id === activeId;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => {
                  setStarting(false);
                  setSelectedId(item.id);
                }}
                style={[
                  styles.threadChip,
                  {
                    borderColor: selected ? theme.primary : theme.border,
                    backgroundColor: selected ? theme.primary : 'transparent',
                  },
                ]}
              >
                <ThemedText
                  type="small"
                  style={{ color: selected ? theme.primaryForeground : theme.text }}
                >
                  {dateTime(item.updatedAt)}
                </ThemedText>
              </Pressable>
            );
          }}
        />
      ) : null}

      {activeId && conversation.isLoading ? (
        <LoadingState />
      ) : (
        <FlatList
          style={styles.list}
          contentContainerStyle={styles.listContent}
          data={messages}
          keyExtractor={(message) => message.id}
          ListEmptyComponent={
            <ThemedText type="small" themeColor="textSecondary" style={styles.intro}>
              Ask about a booking, a payment, or anything else. If our assistant cannot help, your
              question is passed to a member of CIT staff.
            </ThemedText>
          }
          ListFooterComponent={
            <View>
              {pendingText ? (
                <View
                  style={[
                    styles.bubble,
                    { alignSelf: 'flex-end', backgroundColor: theme.primary, opacity: 0.6 },
                  ]}
                >
                  <ThemedText style={{ color: theme.primaryForeground }}>{pendingText}</ThemedText>
                </View>
              ) : null}
              {/* Data Protection Act, 2012 (Act 843): every message in this
                  thread is logged to SupportMessage for QA and compliance,
                  and may be reviewed by staff when the conversation
                  escalates. The customer is told before they type. */}
              <ThemedText type="small" themeColor="textSecondary" style={styles.intro}>
                Conversations are recorded for quality and security. See our privacy policy.
              </ThemedText>
            </View>
          }
          renderItem={({ item }) => {
            const mine = item.sender === 'CUSTOMER';
            return (
              <View
                style={[
                  styles.bubble,
                  mine
                    ? { alignSelf: 'flex-end', backgroundColor: theme.primary }
                    : { alignSelf: 'flex-start', backgroundColor: theme.backgroundElement },
                ]}
              >
                {!mine ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    {item.sender === 'AI_AGENT' ? 'CIT assistant' : 'CIT staff'}
                  </ThemedText>
                ) : null}
                <ThemedText style={mine ? { color: theme.primaryForeground } : undefined}>
                  {item.content}
                </ThemedText>
              </View>
            );
          }}
        />
      )}

      {conversation.data?.takenOver ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.notice}>
          A CIT staff member has taken over this conversation and will reply here.
        </ThemedText>
      ) : conversation.data?.status === 'ESCALATED' ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.notice}>
          This conversation has been passed to CIT staff, who will reply here.
        </ThemedText>
      ) : null}

      <View style={[styles.composer, { borderTopColor: theme.border }]}>
        <TextField
          value={draft}
          onChangeText={setDraft}
          placeholder="Type your message"
          multiline
          maxLength={2000}
          error={sendMessage.isError ? (sendMessage.error as Error).message : undefined}
        />
        <Button
          label="Send"
          loading={sendMessage.isPending}
          disabled={draft.trim().length === 0}
          onPress={send}
        />
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 8,
    gap: 12,
  },
  threadRow: { paddingHorizontal: 24, gap: 8, paddingBottom: 8 },
  threadChip: { borderWidth: 1, borderRadius: 16, paddingVertical: 6, paddingHorizontal: 12 },
  list: { flex: 1 },
  listContent: { padding: 24, gap: 8 },
  intro: { textAlign: 'center' },
  bubble: { maxWidth: '85%', borderRadius: 12, padding: 12, gap: 2 },
  notice: { paddingHorizontal: 24, paddingBottom: 4, textAlign: 'center' },
  composer: { borderTopWidth: 1, padding: 16, gap: 8, paddingBottom: 100 },
});
