import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { router } from 'expo-router';
import { SymbolView } from "expo-symbols";
import { Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from 'react-native-safe-area-context';


export default function RiddleTemplate({
  children,
  headerData,
  isLockedMode,
  gameFinished,
  handleReset,
  footer,
}: {
  children: React.ReactNode,
  headerData: {topBarHeader: string, title: string, subtitle: string},
  isLockedMode: boolean,
  gameFinished: boolean,
  handleReset: () => void,
    footer: React.ReactNode,
}) {
  const theme = useTheme();

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.topBar}>
          {/* Top Bar */}
          <View style={styles.topBar}>
            {isLockedMode && !gameFinished ? (
              <View
                style={[
                  styles.navPill,
                  { backgroundColor: theme.card, borderColor: theme.border },
                ]}>
                <SymbolView
                  name={{ ios: 'lock.fill' }}
                  size={13}
                  tintColor={theme.textSecondary}
                  fallback={<ThemedText type="smallBold">🔒</ThemedText>}
                />
                <ThemedText type="smallBold" themeColor="textSecondary">
                  Locked
                </ThemedText>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back to home"
                onPress={() => router.back()}
                style={({ pressed }) => [
                  styles.navPill,
                  { backgroundColor: theme.card, borderColor: theme.border },
                  pressed && styles.pressed,
                ]}>
                <SymbolView
                  name={{ ios: 'chevron.left' }}
                  size={14}
                  tintColor={theme.text}
                  fallback={<ThemedText type="smallBold">‹</ThemedText>}
                />
                <ThemedText type="smallBold">Back</ThemedText>
              </Pressable>
            )}
  
            <ThemedText type="eyebrow" themeColor="textSecondary" style={{flexGrow: 1, textAlign: "center"}}>
              {headerData.topBarHeader}
            </ThemedText>
  
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Reset color match"
              onPress={handleReset}
              style={({ pressed }) => [
                styles.navPill,
                { backgroundColor: theme.card, borderColor: theme.border },
                pressed && styles.pressed,
              ]}>
              <SymbolView
                name={{ ios: 'arrow.counterclockwise' }}
                size={13}
                tintColor={theme.text}
                fallback={<ThemedText type="smallBold">↻</ThemedText>}
              />
              <ThemedText type="smallBold">Reset</ThemedText>
            </Pressable>
          </View>
        </View>

        {/* Header */}
        <View style={styles.header}>
          <ThemedText type="title">{headerData.title}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">{headerData.subtitle}</ThemedText>
        </View>
        
        {/* Main Content */}
        <View style={[styles.mainContent, {backgroundColor: theme.card, borderColor: theme.border}]}>
          {children}
        </View>
        {footer}
      </SafeAreaView>
    </ThemedView>
  );
}


const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
  },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
    gap: Spacing.three,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  navPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  header: {
    gap: 4,
  },
  pressed: {
    opacity: 0.8,
  },
  mainContent: {
    flex: 1, 
    overflow: "hidden", 
    borderRadius: 24, 
    borderWidth: StyleSheet.hairlineWidth,
    position: "relative",
  }
});
