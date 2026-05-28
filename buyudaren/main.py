from __future__ import annotations

import math
import random
from dataclasses import dataclass

import pygame

WIDTH = 1280
HEIGHT = 720
FPS = 60
SEA_TOP = 90
SEA_BOTTOM = HEIGHT - 110
CANNON_Y = HEIGHT - 70
BULLET_SPEED = 760
BULLET_LIFETIME = 1.3
COIN_PICKUP_RADIUS = 46


@dataclass(frozen=True)
class FishType:
    name: str
    color: tuple[int, int, int]
    radius: int
    speed: float
    health: int
    score: int
    amplitude: float
    frequency: float


@dataclass
class Bullet:
    x: float
    y: float
    vx: float
    vy: float
    radius: float
    damage: int
    life: float


@dataclass
class Fish:
    kind: FishType
    x: float
    origin_y: float
    direction: int
    age: float
    phase: float
    hp: int


@dataclass
class Popup:
    x: float
    y: float
    text: str
    color: tuple[int, int, int]
    life: float


class Game:
    def __init__(self) -> None:
        pygame.init()
        pygame.display.set_caption("捕鱼达人 MVP")
        self.screen = pygame.display.set_mode((WIDTH, HEIGHT))
        self.clock = pygame.time.Clock()
        self.font = pygame.font.SysFont("microsoftyaheiui", 24)
        self.small_font = pygame.font.SysFont("microsoftyaheiui", 18)
        self.big_font = pygame.font.SysFont("microsoftyaheiui", 36, bold=True)
        self.running = True
        self.fish_types = (
            FishType("小丑鱼", (255, 196, 60), 18, 190, 1, 5, 22, 2.3),
            FishType("蓝鱼", (85, 196, 255), 26, 145, 2, 12, 34, 1.7),
            FishType("鲨鱼", (170, 210, 235), 40, 95, 5, 50, 18, 1.0),
        )
        self.reset()

    def reset(self) -> None:
        self.score = 0
        self.coins = 120
        self.combo = 0
        self.power_level = 1
        self.spawn_timer = 0.0
        self.shoot_timer = 0.0
        self.hit_flash = 0.0
        self.bullets: list[Bullet] = []
        self.fish: list[Fish] = []
        self.popups: list[Popup] = []
        self.instructions_timer = 8.0

    def run(self) -> None:
        while self.running:
            dt = self.clock.tick(FPS) / 1000
            self.handle_events()
            self.update(dt)
            self.draw()
        pygame.quit()

    def handle_events(self) -> None:
        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                self.running = False
            elif event.type == pygame.KEYDOWN:
                if event.key == pygame.K_ESCAPE:
                    self.running = False
                elif event.key == pygame.K_r:
                    self.reset()
                elif event.key in (pygame.K_1, pygame.K_2, pygame.K_3, pygame.K_4, pygame.K_5):
                    self.power_level = event.key - pygame.K_0
                elif event.key in (pygame.K_SPACE, pygame.K_RETURN):
                    self.fire()
            elif event.type == pygame.MOUSEBUTTONDOWN and event.button == 1:
                self.fire()
            elif event.type == pygame.MOUSEWHEEL:
                self.power_level = max(1, min(5, self.power_level + event.y))

    def fire(self) -> None:
        if self.shoot_timer > 0:
            return
        cost = max(0, self.power_level - 1)
        if self.coins < cost:
            self.popups.append(Popup(WIDTH / 2, HEIGHT - 140, "金币不足", (255, 140, 140), 0.6))
            return

        mouse_x, mouse_y = pygame.mouse.get_pos()
        angle = math.atan2(mouse_y - CANNON_Y, mouse_x - WIDTH / 2)
        angle = max(-math.pi + 0.15, min(-0.15, angle))
        muzzle_x = WIDTH / 2 + math.cos(angle) * 50
        muzzle_y = CANNON_Y + math.sin(angle) * 50
        speed = BULLET_SPEED + self.power_level * 45
        radius = 8 + self.power_level * 2
        damage = self.power_level
        self.bullets.append(
            Bullet(
                muzzle_x,
                muzzle_y,
                math.cos(angle) * speed,
                math.sin(angle) * speed,
                radius,
                damage,
                BULLET_LIFETIME,
            )
        )
        self.coins -= cost
        self.shoot_timer = max(0.12, 0.24 - self.power_level * 0.018)

    def update(self, dt: float) -> None:
        self.spawn_timer -= dt
        self.shoot_timer = max(0.0, self.shoot_timer - dt)
        self.hit_flash = max(0.0, self.hit_flash - dt)
        self.instructions_timer = max(0.0, self.instructions_timer - dt)

        difficulty = 1 + self.score / 220
        if self.spawn_timer <= 0:
            self.spawn_fish(difficulty)
            self.spawn_timer = max(0.28, 1.0 - difficulty * 0.05 + random.uniform(-0.16, 0.1))

        for bullet in self.bullets[:]:
            bullet.x += bullet.vx * dt
            bullet.y += bullet.vy * dt
            bullet.life -= dt
            offscreen = bullet.x < -40 or bullet.x > WIDTH + 40 or bullet.y < SEA_TOP - 40 or bullet.y > HEIGHT + 40
            if bullet.life <= 0 or offscreen:
                self.bullets.remove(bullet)

        for fish in self.fish[:]:
            fish.age += dt
            fish.x += fish.direction * fish.kind.speed * difficulty * dt
            if fish.x < -80 or fish.x > WIDTH + 80:
                self.fish.remove(fish)

        for popup in self.popups[:]:
            popup.y -= 38 * dt
            popup.life -= dt
            if popup.life <= 0:
                self.popups.remove(popup)

        self.handle_collisions()

    def spawn_fish(self, difficulty: float) -> None:
        roll = random.random()
        if roll < min(0.18 + difficulty * 0.015, 0.36):
            kind = self.fish_types[2]
        elif roll < 0.58:
            kind = self.fish_types[1]
        else:
            kind = self.fish_types[0]

        direction = random.choice((-1, 1))
        x = -60 if direction == 1 else WIDTH + 60
        margin = kind.radius + 8
        origin_y = random.uniform(SEA_TOP + margin, SEA_BOTTOM - margin)
        phase = random.uniform(0, math.tau)
        self.fish.append(Fish(kind, x, origin_y, direction, 0.0, phase, kind.health))

    def handle_collisions(self) -> None:
        for bullet in self.bullets[:]:
            for fish in self.fish[:]:
                fish_y = self.get_fish_y(fish)
                if math.hypot(bullet.x - fish.x, bullet.y - fish_y) > bullet.radius + fish.kind.radius:
                    continue

                if bullet in self.bullets:
                    self.bullets.remove(bullet)
                fish.hp -= bullet.damage
                self.hit_flash = 0.08
                if fish.hp > 0:
                    self.combo += 1
                    self.popups.append(Popup(fish.x, fish_y - 18, f"连击 {self.combo}", (255, 245, 170), 0.35))
                    break

                if fish in self.fish:
                    self.fish.remove(fish)
                reward = fish.kind.score * self.power_level
                self.score += reward
                self.coins += reward
                self.combo += 1
                bonus = " 暴击" if self.combo and self.combo % 10 == 0 else ""
                self.popups.append(Popup(fish.x, fish_y, f"+{reward}{bonus}", (255, 220, 120), 0.7))
                break
            else:
                continue

    def get_fish_y(self, fish: Fish) -> float:
        return fish.origin_y + math.sin(fish.age * fish.kind.frequency + fish.phase) * fish.kind.amplitude

    def draw(self) -> None:
        self.screen.fill((8, 30, 60))
        pygame.draw.rect(self.screen, (9, 56, 108), (0, SEA_TOP, WIDTH, HEIGHT - SEA_TOP))
        for i in range(7):
            wave_y = SEA_TOP + i * 82
            color = (14, 78 + i * 10, 130 + i * 8)
            pygame.draw.ellipse(self.screen, color, (-80, wave_y, WIDTH + 160, 54), 2)

        for fish in self.fish:
            self.draw_fish(fish)
        for bullet in self.bullets:
            pygame.draw.circle(self.screen, (255, 248, 180), (int(bullet.x), int(bullet.y)), int(bullet.radius))
            pygame.draw.circle(self.screen, (255, 160, 80), (int(bullet.x), int(bullet.y)), int(bullet.radius), 2)

        self.draw_cannon()
        self.draw_ui()

        if self.hit_flash > 0:
            overlay = pygame.Surface((WIDTH, HEIGHT), pygame.SRCALPHA)
            overlay.fill((255, 255, 255, int(self.hit_flash / 0.08 * 55)))
            self.screen.blit(overlay, (0, 0))

        pygame.display.flip()

    def draw_fish(self, fish: Fish) -> None:
        y = self.get_fish_y(fish)
        x = fish.x
        body_w = fish.kind.radius * 2.2
        body_h = fish.kind.radius * 1.25
        body_rect = pygame.Rect(0, 0, body_w, body_h)
        body_rect.center = (x, y)
        pygame.draw.ellipse(self.screen, fish.kind.color, body_rect)
        tail_dir = -fish.direction
        tail = [
            (x + fish.kind.radius * tail_dir, y),
            (x + fish.kind.radius * 1.8 * tail_dir, y - fish.kind.radius * 0.8),
            (x + fish.kind.radius * 1.8 * tail_dir, y + fish.kind.radius * 0.8),
        ]
        fin = [
            (x - fish.kind.radius * 0.15 * fish.direction, y - fish.kind.radius * 0.2),
            (x - fish.kind.radius * 0.7 * fish.direction, y - fish.kind.radius * 1.05),
            (x + fish.kind.radius * 0.25 * fish.direction, y - fish.kind.radius * 0.82),
        ]
        pygame.draw.polygon(self.screen, fish.kind.color, tail)
        pygame.draw.polygon(self.screen, tuple(min(255, c + 25) for c in fish.kind.color), fin)
        eye_x = x + fish.kind.radius * 0.55 * fish.direction
        pygame.draw.circle(self.screen, (255, 255, 255), (int(eye_x), int(y - fish.kind.radius * 0.18)), max(3, fish.kind.radius // 5))
        pygame.draw.circle(self.screen, (20, 20, 20), (int(eye_x), int(y - fish.kind.radius * 0.18)), max(1, fish.kind.radius // 9))
        if fish.hp > 1:
            hp_text = self.small_font.render(str(fish.hp), True, (240, 248, 255))
            self.screen.blit(hp_text, hp_text.get_rect(center=(x, y - fish.kind.radius - 18)))

    def draw_cannon(self) -> None:
        mouse_x, mouse_y = pygame.mouse.get_pos()
        angle = math.atan2(mouse_y - CANNON_Y, mouse_x - WIDTH / 2)
        angle = max(-math.pi + 0.15, min(-0.15, angle))
        base_color = (88, 106, 140)
        barrel_color = (174, 204, 255)
        pygame.draw.circle(self.screen, base_color, (WIDTH // 2, CANNON_Y), 44)
        muzzle_x = WIDTH / 2 + math.cos(angle) * 54
        muzzle_y = CANNON_Y + math.sin(angle) * 54
        pygame.draw.line(self.screen, barrel_color, (WIDTH / 2, CANNON_Y), (muzzle_x, muzzle_y), 18)
        pygame.draw.circle(self.screen, (235, 244, 255), (WIDTH // 2, CANNON_Y), 16)

    def draw_ui(self) -> None:
        title = self.big_font.render("捕鱼达人 MVP", True, (240, 249, 255))
        self.screen.blit(title, (28, 18))

        stats = [
            f"积分 {self.score}",
            f"金币 {self.coins}",
            f"倍率 {self.power_level}x",
            f"连击 {self.combo}",
        ]
        for i, text in enumerate(stats):
            surface = self.font.render(text, True, (245, 248, 255))
            self.screen.blit(surface, (32 + i * 170, 62))

        legend = "小鱼 5 分 | 蓝鱼 12 分 | 鲨鱼 50 分"
        legend_surface = self.small_font.render(legend, True, (198, 225, 255))
        self.screen.blit(legend_surface, (WIDTH - legend_surface.get_width() - 28, 28))

        power_tip = self.small_font.render("左键/空格发射，滚轮或数字键切倍率，R 重开", True, (198, 225, 255))
        self.screen.blit(power_tip, (WIDTH - power_tip.get_width() - 28, 58))

        if self.instructions_timer > 0:
            hint = self.font.render("先打小鱼攒金币，再切高倍率追鲨鱼。", True, (255, 236, 176))
            self.screen.blit(hint, hint.get_rect(center=(WIDTH / 2, HEIGHT - 28)))

        for popup in self.popups:
            alpha = max(0, min(255, int(255 * min(1.0, popup.life / 0.4))))
            surface = self.font.render(popup.text, True, popup.color)
            surface.set_alpha(alpha)
            self.screen.blit(surface, surface.get_rect(center=(popup.x, popup.y)))


if __name__ == "__main__":
    Game().run()
