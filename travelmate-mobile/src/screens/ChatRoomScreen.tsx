/**
 * Chat Room Screen for TravelMate Mobile
 * Real-time group chat with theme-aware WCAG AA bubbles, safe area insets, and inline error recovery
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Image,
  ActivityIndicator,
  Alert,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { StateView } from '../components/ui';
import { chatService, ChatMessage, GroupMember } from '../services/chatService';
import * as Location from 'expo-location';

type ChatRoomScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'ChatRoom'>;
type ChatRoomScreenRouteProp = RouteProp<RootStackParamList, 'ChatRoom'>;

interface Props {
  navigation: ChatRoomScreenNavigationProp;
  route: ChatRoomScreenRouteProp;
}

const ChatRoomScreen: React.FC<Props> = ({ navigation, route }) => {
  const { groupId, groupName } = route.params;
  const { user } = useAuth();
  const { theme } = useTheme();
  const { colors, radii, layout, shadows } = theme;
  const insets = useSafeAreaInsets();
  const flatListRef = useRef<FlatList<ChatMessage>>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isRetrying, setIsRetrying] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isSendingLocation, setIsSendingLocation] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadMessages = useCallback(
    async (manualRetry = false) => {
      if (manualRetry) {
        setIsRetrying(true);
      }
      try {
        const response = await chatService.getMessages(groupId);
        setMessages([...response.content].reverse());
        setLoadError(null);
        await chatService.markAsRead(groupId);
      } catch (error) {
        console.error('Failed to load messages:', error);
        setLoadError('메시지를 불러오지 못했습니다. 네트워크 상태를 확인해주세요.');
      } finally {
        setIsLoading(false);
        if (manualRetry) {
          setIsRetrying(false);
        }
      }
    },
    [groupId]
  );

  const loadMembers = useCallback(async () => {
    try {
      const memberList = await chatService.getGroupMembers(groupId);
      setMembers(memberList);
    } catch (error) {
      console.error('Failed to load members:', error);
    }
  }, [groupId]);

  useEffect(() => {
    loadMessages();
    loadMembers();

    // Poll for new messages every 5 seconds
    const pollInterval = setInterval(() => {
      loadMessages();
    }, 5000);

    return () => clearInterval(pollInterval);
  }, [loadMessages, loadMembers]);

  useEffect(() => {
    navigation.setOptions({
      headerTitle: groupName,
      headerRight: () => (
        <TouchableOpacity
          onPress={() => setShowMembers((prev) => !prev)}
          accessibilityRole="button"
          accessibilityLabel={
            showMembers
              ? `멤버 목록 닫기, 현재 ${members.length}명`
              : `멤버 목록 보기, 현재 ${members.length}명`
          }
          accessibilityState={{ expanded: showMembers }}
          hitSlop={layout.hitSlop}
          activeOpacity={0.75}
          style={[
            styles.headerButton,
            {
              backgroundColor: showMembers ? colors.primary : colors.primarySoft,
              borderColor: colors.primaryBorder,
              borderRadius: radii.full,
              minHeight: layout.minTouchSize,
              minWidth: layout.minTouchSize,
            },
          ]}
        >
          <Text
            style={[
              styles.headerButtonText,
              { color: showMembers ? colors.onPrimary : colors.primary },
            ]}
          >
            👥 {members.length}명
          </Text>
        </TouchableOpacity>
      ),
    });
  }, [
    navigation,
    groupName,
    members.length,
    showMembers,
    colors.primary,
    colors.primarySoft,
    colors.primaryBorder,
    colors.onPrimary,
    radii.full,
    layout.hitSlop,
    layout.minTouchSize,
  ]);

  const handleSend = async () => {
    if (!inputText.trim() || isSending) return;

    setIsSending(true);
    try {
      const newMessage = await chatService.sendMessage(groupId, {
        content: inputText.trim(),
        messageType: 'TEXT',
      });
      setMessages((prev) => [...prev, newMessage]);
      setInputText('');

      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (error) {
      Alert.alert('오류', '메시지 전송에 실패했습니다.');
    } finally {
      setIsSending(false);
    }
  };

  const handleSendLocation = async () => {
    if (isSendingLocation) return;

    setIsSendingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('권한 필요', '위치 공유를 위해 위치 권한이 필요합니다.');
        return;
      }

      const location = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = location.coords;

      const [address] = await Location.reverseGeocodeAsync({ latitude, longitude });
      const locationName = address
        ? `${address.city || ''} ${address.street || ''}`.trim() || '현재 위치'
        : '현재 위치';

      const newMessage = await chatService.sendMessage(groupId, {
        content: locationName,
        messageType: 'LOCATION',
        latitude,
        longitude,
        locationName,
      });
      setMessages((prev) => [...prev, newMessage]);

      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (error) {
      Alert.alert('오류', '위치 공유에 실패했습니다.');
    } finally {
      setIsSendingLocation(false);
    }
  };

  const openLocation = (latitude: number, longitude: number) => {
    const url = Platform.select({
      ios: `maps://app?daddr=${latitude},${longitude}`,
      android: `geo:${latitude},${longitude}?q=${latitude},${longitude}`,
    });

    if (url) {
      Linking.openURL(url);
    }
  };

  const renderMessage = ({ item, index }: { item: ChatMessage; index: number }) => {
    const isMyMessage = item.isMine || (user != null && item.senderId === user.id);
    const showAvatar =
      !isMyMessage && (index === 0 || messages[index - 1]?.senderId !== item.senderId);
    const showName = showAvatar;

    // System message (high contrast surfaceMuted + textSecondary)
    if (item.messageType === 'SYSTEM') {
      return (
        <View style={styles.systemMessageContainer}>
          <View
            style={[
              styles.systemMessagePill,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.systemMessageText, { color: colors.textSecondary }]}>
              {item.content}
            </Text>
          </View>
        </View>
      );
    }

    return (
      <View style={[styles.messageRow, isMyMessage && styles.messageRowRight]}>
        {!isMyMessage && (
          <View style={styles.avatarContainer}>
            {showAvatar ? (
              item.senderProfileImageUrl ? (
                <Image source={{ uri: item.senderProfileImageUrl }} style={styles.avatar} />
              ) : (
                <View
                  style={[
                    styles.avatar,
                    styles.avatarPlaceholder,
                    { backgroundColor: colors.primarySoft, borderColor: colors.primaryBorder },
                  ]}
                >
                  <Text style={[styles.avatarText, { color: colors.primary }]}>
                    {item.senderNickname.charAt(0).toUpperCase()}
                  </Text>
                </View>
              )
            ) : (
              <View style={styles.avatarSpacer} />
            )}
          </View>
        )}

        <View
          style={[
            styles.messageBubbleContainer,
            isMyMessage && styles.messageBubbleContainerRight,
          ]}
        >
          {showName && (
            <Text style={[styles.senderName, { color: colors.textSecondary }]}>
              {item.senderNickname}
            </Text>
          )}

          {item.messageType === 'LOCATION' ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`위치 공유: ${item.locationName || item.content}. 탭하여 지도 열기`}
              activeOpacity={0.8}
              style={[
                styles.locationBubble,
                shadows.sm,
                isMyMessage
                  ? { backgroundColor: colors.primary, borderColor: colors.primary }
                  : { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              onPress={() => {
                if (item.latitude != null && item.longitude != null) {
                  openLocation(item.latitude, item.longitude);
                }
              }}
            >
              <Text style={styles.locationIcon} accessibilityElementsHidden>
                📍
              </Text>
              <Text
                style={[
                  styles.locationText,
                  { color: isMyMessage ? colors.onPrimary : colors.textPrimary },
                ]}
              >
                {item.locationName || item.content}
              </Text>
              <Text
                style={[
                  styles.locationHint,
                  { color: isMyMessage ? colors.onPrimaryMuted : colors.textMuted },
                ]}
              >
                탭하여 지도 열기
              </Text>
            </TouchableOpacity>
          ) : item.messageType === 'IMAGE' ? (
            <View
              style={[
                styles.imageBubble,
                { borderColor: colors.border, backgroundColor: colors.surface },
              ]}
            >
              <Image
                source={{ uri: item.imageUrl }}
                style={styles.messageImage}
                accessibilityLabel="공유된 이미지"
              />
            </View>
          ) : (
            <View
              style={[
                styles.messageBubble,
                shadows.sm,
                isMyMessage
                  ? [styles.myMessageBubble, { backgroundColor: colors.primary }]
                  : {
                      backgroundColor: colors.surface,
                      borderWidth: 1,
                      borderColor: colors.border,
                    },
              ]}
            >
              <Text
                style={[
                  styles.messageText,
                  { color: isMyMessage ? colors.onPrimary : colors.textPrimary },
                ]}
              >
                {item.content}
              </Text>
            </View>
          )}

          <Text
            style={[
              styles.messageTime,
              { color: colors.textMuted },
              isMyMessage && styles.messageTimeRight,
            ]}
          >
            {new Date(item.createdAt).toLocaleTimeString('ko-KR', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </Text>
        </View>
      </View>
    );
  };

  const renderMemberItem = ({ item }: { item: GroupMember }) => (
    <View style={styles.memberItem}>
      <View style={styles.memberAvatarWrap}>
        {item.profileImageUrl ? (
          <Image source={{ uri: item.profileImageUrl }} style={styles.memberAvatar} />
        ) : (
          <View
            style={[
              styles.memberAvatar,
              styles.avatarPlaceholder,
              { backgroundColor: colors.primarySoft, borderColor: colors.primaryBorder },
            ]}
          >
            <Text style={[styles.avatarText, { color: colors.primary }]}>
              {item.nickname.charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
        {item.isOnline && (
          <View
            style={[
              styles.onlineIndicator,
              { backgroundColor: colors.success, borderColor: colors.surface },
            ]}
          />
        )}
      </View>
      <View style={styles.memberInfo}>
        <Text style={[styles.memberName, { color: colors.textPrimary }]} numberOfLines={1}>
          {item.nickname}
        </Text>
        <Text style={[styles.memberRole, { color: colors.textMuted }]}>
          {item.role === 'OWNER' ? '방장' : item.role === 'ADMIN' ? '관리자' : '멤버'}
        </Text>
      </View>
    </View>
  );

  const canSend = inputText.trim().length > 0 && !isSending;

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.textMuted }]}>
          대화 내용을 불러오는 중...
        </Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      {/* Members Panel */}
      {showMembers && (
        <View
          style={[
            styles.membersPanel,
            { backgroundColor: colors.surface, borderBottomColor: colors.border },
          ]}
        >
          <Text style={[styles.membersPanelTitle, { color: colors.textPrimary }]}>
            참여 멤버 ({members.length}명)
          </Text>
          <FlatList
            data={members}
            renderItem={renderMemberItem}
            keyExtractor={(item) => item.id.toString()}
            horizontal
            showsHorizontalScrollIndicator={false}
          />
        </View>
      )}

      {/* Inline Error Banner */}
      {loadError && (
        <View
          accessibilityRole="alert"
          style={[
            styles.errorBanner,
            {
              backgroundColor: colors.errorBg,
              borderBottomColor: colors.error,
            },
          ]}
        >
          <Text style={[styles.errorBannerText, { color: colors.errorText }]} numberOfLines={2}>
            ⚠️ {loadError}
          </Text>
          <TouchableOpacity
            onPress={() => loadMessages(true)}
            disabled={isRetrying}
            accessibilityRole="button"
            accessibilityLabel="메시지 다시 불러오기"
            hitSlop={layout.hitSlop}
            style={[
              styles.retryButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.error,
                borderRadius: radii.sm,
              },
            ]}
          >
            {isRetrying ? (
              <ActivityIndicator size="small" color={colors.errorText} />
            ) : (
              <Text style={[styles.retryButtonText, { color: colors.errorText }]}>다시 시도</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Messages */}
      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={[
          styles.messagesContainer,
          messages.length === 0 && styles.emptyMessagesContainer,
        ]}
        ListEmptyComponent={
          <StateView
            icon="💬"
            title="아직 대화가 없어요"
            description="첫 인사를 건네 여행 이야기를 시작해보세요!"
            compact
            style={styles.emptyState}
          />
        }
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => {
          if (messages.length > 0) {
            flatListRef.current?.scrollToEnd({ animated: false });
          }
        }}
      />

      {/* Input Bar */}
      <View
        style={[
          styles.inputContainer,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            paddingBottom: Math.max(insets.bottom, 10),
          },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.attachButton,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.border,
              minWidth: layout.minTouchSize,
              minHeight: layout.minTouchSize,
            },
          ]}
          onPress={handleSendLocation}
          disabled={isSendingLocation}
          accessibilityRole="button"
          accessibilityLabel="현재 위치 공유"
          accessibilityState={{ busy: isSendingLocation, disabled: isSendingLocation }}
          hitSlop={layout.hitSlop}
        >
          {isSendingLocation ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Text style={styles.attachButtonText} accessibilityElementsHidden>
              📍
            </Text>
          )}
        </TouchableOpacity>

        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: colors.inputBg,
              borderColor: colors.inputBorder,
              color: colors.textPrimary,
            },
          ]}
          value={inputText}
          onChangeText={setInputText}
          placeholder="메시지를 입력하세요..."
          placeholderTextColor={colors.placeholder}
          accessibilityLabel="메시지 입력"
          multiline
          maxLength={1000}
        />

        <TouchableOpacity
          style={[
            styles.sendButton,
            {
              minWidth: 60,
              minHeight: layout.minTouchSize,
              backgroundColor: canSend ? colors.primary : colors.surfaceMuted,
              borderWidth: canSend ? 0 : 1,
              borderColor: colors.border,
            },
          ]}
          onPress={handleSend}
          disabled={!canSend}
          accessibilityRole="button"
          accessibilityLabel="메시지 전송"
          accessibilityState={{ disabled: !canSend, busy: isSending }}
          hitSlop={layout.hitSlop}
        >
          {isSending ? (
            <ActivityIndicator size="small" color={colors.onPrimary} />
          ) : (
            <Text
              style={[
                styles.sendButtonText,
                { color: canSend ? colors.onPrimary : colors.textMuted },
              ]}
            >
              전송
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '500',
  },
  headerButton: {
    paddingHorizontal: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerButtonText: {
    fontSize: 13,
    fontWeight: '700',
  },
  membersPanel: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  membersPanelTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 12,
  },
  memberItem: {
    alignItems: 'center',
    marginRight: 16,
    width: 60,
  },
  memberAvatarWrap: {
    position: 'relative',
  },
  memberAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  memberInfo: {
    alignItems: 'center',
    marginTop: 6,
  },
  memberName: {
    fontSize: 12,
    fontWeight: '600',
  },
  memberRole: {
    fontSize: 12,
    marginTop: 2,
  },
  onlineIndicator: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 12,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  retryButton: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  retryButtonText: {
    fontSize: 13,
    fontWeight: '700',
  },
  messagesContainer: {
    padding: 16,
    paddingBottom: 12,
  },
  emptyMessagesContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  emptyState: {
    marginVertical: 16,
  },
  messageRow: {
    flexDirection: 'row',
    marginBottom: 10,
    alignItems: 'flex-end',
  },
  messageRowRight: {
    justifyContent: 'flex-end',
  },
  avatarContainer: {
    marginRight: 8,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  avatarPlaceholder: {
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '700',
  },
  avatarSpacer: {
    width: 36,
  },
  messageBubbleContainer: {
    maxWidth: '78%',
  },
  messageBubbleContainerRight: {
    alignItems: 'flex-end',
  },
  senderName: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
    marginLeft: 4,
  },
  messageBubble: {
    borderRadius: 18,
    borderTopLeftRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  myMessageBubble: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 4,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 21,
  },
  messageTime: {
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
  },
  messageTimeRight: {
    marginRight: 4,
    marginLeft: 0,
  },
  systemMessageContainer: {
    alignItems: 'center',
    marginVertical: 12,
  },
  systemMessagePill: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
  },
  systemMessageText: {
    fontSize: 12,
    fontWeight: '600',
  },
  locationBubble: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    alignItems: 'center',
    minWidth: 164,
  },
  locationIcon: {
    fontSize: 24,
    marginBottom: 4,
  },
  locationText: {
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  locationHint: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 4,
  },
  imageBubble: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  messageImage: {
    width: 210,
    height: 210,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 8,
  },
  attachButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  attachButtonText: {
    fontSize: 20,
  },
  input: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    minHeight: 44,
    maxHeight: 108,
  },
  sendButton: {
    borderRadius: 22,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonText: {
    fontSize: 15,
    fontWeight: '700',
  },
});

export default ChatRoomScreen;
