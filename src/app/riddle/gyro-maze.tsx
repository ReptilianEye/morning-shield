import {
  Canvas,
  Fill,
  Group,
  Image,
  Matrix4,
  multiply4,
  point,
  rotateX,
  rotateY,
  scale,
  Shader,
  Skia,
  translate,
} from '@shopify/react-native-skia';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { PropsWithChildren, useCallback, useMemo, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import {
  Ball as BallState,
  getBumped as collide,
  makeWorld,
  pAdd,
  pLen,
  pReflect,
  pScale,
  useWorldImage,
} from '@/game/world';
import { median, Motion, useDeviceAccelorometer } from '@/hooks/device';
import { useTheme } from '@/hooks/use-theme';
import { Images, useImages } from '@/hooks/images';

const width = 256;
const height = 256;
const unit = 16;

const xs: number[] = [];
const ys: number[] = [];

const ball: BallState = {
  pos: { x: 4, y: 1 },
  vel: { x: 0.0, y: 0.0 },
  radius: 0.375,
  squish: 0.0,
};

const world = makeWorld(
  '11111111111',
  '10000s1e001',
  '1000001e001',
  '10011111001',
  '10000000001',
  '10000000001',
  '11111111111'
);

function stepGame(motion: Motion) {
  xs.push(motion.x);
  ys.push(motion.y);
  if (xs.length > 3) xs.shift();
  if (ys.length > 3) ys.shift();
  const xTilt = -median(xs);
  const yTilt = +median(ys);
  ball.pos = pAdd(ball.pos, ball.vel);
  ball.vel.x += xTilt * 0.01;
  ball.vel.y += yTilt * 0.01;

  for (const norm of collide(world, ball)) {
    const vel = pReflect(ball.vel, norm);
    const k = ball.radius / pLen(norm);
    const move = pScale(norm, k - 1);
    ball.pos = pAdd(ball.pos, move);
    ball.vel = pScale(vel, 0.8);
  }

  return { xTilt, yTilt };
}

const imageSources = {
  ball: require('@/assets/game/ball.png'),
  tile: require('@/assets/game/tile.png'),
  wall: require('@/assets/game/wall.png'),
};

function Info({ children }: PropsWithChildren) {
  return (
    <View style={styles.infoContainer}>
      <Text>{children}</Text>
    </View>
  );
}

function Ball({ matrix, images }: { matrix: Matrix4; images: Images }) {
  const zero = -ball.radius;
  const size = 2 * ball.radius;
  return (
    <Image
      image={images['ball']}
      matrix={matrix}
      x={zero}
      y={zero}
      width={size}
      height={size}
    />
  );
}

const worldVisualLayers = 5;

function World({ matrix, images }: { matrix: Matrix4; images: Images }) {
  const worldLower = useWorldImage(world, images, unit, false);
  const worldUpper = useWorldImage(world, images, unit, true);
  if (!worldLower || !worldUpper) return;
  const ms = [];
  for (let i = 0; i < worldVisualLayers; i++) {
    const m = multiply4(matrix, translate(0, 0, 0.2 * i));
    ms.push(m);
  }

  return (
    <>
      <Image
        image={worldLower}
        matrix={matrix}
        x={-0.5}
        y={-0.5}
        width={world.width}
        height={world.height}
      />
      {ms.map((m, i) => (
        <Image
          key={i}
          image={worldUpper}
          matrix={m}
          x={-0.5}
          y={-0.5}
          width={world.width}
          height={world.height}
        />
      ))}
    </>
  );
}

export default function GyroMazeRiddleScreen() {
  const theme = useTheme();
  const { available, granted, motion } = useDeviceAccelorometer(10);
  const { images, error, total, ready } = useImages(imageSources);
  const [area, setArea] = useState({ width: 0, height: 0 });

  const handleAreaLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setArea({ width, height });
  }, []);

  // Square viewport that adapts to the width of the screen.
  const size =
    area.width > 0
      ? Math.floor(Math.min(area.width, area.height > 0 ? area.height : area.width))
      : 0;

  const source = useMemo(
    () =>
      Skia.RuntimeEffect.Make(`
vec4 main(vec2 pos) {
  // normalized x,y values go from 0 to 1 across the square viewport
  vec2 normalized = pos/vec2(${size > 0 ? size : width});
  return vec4(normalized.x, normalized.y, 0.5, 1);
}`)!,
    [size]
  );

  const o = point(0.5 * width, 0.5 * height);
  const { xTilt, yTilt } = stepGame(motion);

  const viewMatrix = translate(-ball.pos.x, -ball.pos.y);
  const rotMatrix = multiply4(rotateX(-yTilt), rotateY(+xTilt));
  const ballMatrix = multiply4(translate(ball.pos.x, ball.pos.y), rotMatrix);

  let content;
  if (ready < total) content = <Info>Loading: {ready}/{total}</Info>;
  else if (error) content = <Info>Loading failed: {error}</Info>;
  else if (!available) content = <Info>Accelerometer not present</Info>;
  else if (!granted) content = <Info>Sensor permissions not granted</Info>;
  else if (size > 0) {
    const k = size / width;
    content = (
      <View style={[styles.viewport, { borderColor: theme.border }]}>
        <Canvas style={{ width: size, height: size }}>
          <Fill>
            <Shader source={source} />
          </Fill>
          <Group matrix={scale(k, k)}>
            <Group matrix={translate(o.x, o.y)}>
              <Group matrix={scale(16, 16)}>
                <Group matrix={viewMatrix}>
                  <World matrix={rotMatrix} images={images} />
                  <Ball matrix={ballMatrix} images={images} />
                </Group>
              </Group>
            </Group>
          </Group>
        </Canvas>
      </View>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to home"
            onPress={() => router.back()}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
            <ThemedText type="smallBold">‹ Back</ThemedText>
          </Pressable>
          <ThemedText type="eyebrow" themeColor="textSecondary">
            RIDDLE 2
          </ThemedText>
          <View style={styles.topBarSpacer} />
        </View>

        <View style={styles.header}>
          <ThemedText type="title">Gyroscope Maze</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Tilt your phone to steer the ball from top-left to the goal sensor at bottom-right.
          </ThemedText>
        </View>

        <View style={styles.canvasArea} onLayout={handleAreaLayout}>
          {content}
        </View>
      </SafeAreaView>
      <StatusBar style="auto" />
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
    padding: Spacing.four,
    gap: Spacing.three,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topBarSpacer: {
    width: 64,
  },
  backButton: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 999,
  },
  header: {
    gap: Spacing.one,
  },
  canvasArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewport: {
    margin: Spacing.two,
    borderWidth: 1.5,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  infoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.75,
  },
});
