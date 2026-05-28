#!/usr/bin/env python3
import argparse
import math
import random
import wave
from array import array
from pathlib import Path

SAMPLE_RATE = 44100


def clamp(value, minimum=-1.0, maximum=1.0):
    return max(minimum, min(maximum, value))


def env_exp(t, decay=8.0, attack=0.004):
    if t < attack:
        return t / attack
    return math.exp(-(t - attack) * decay)


def env_adsr(t, duration, attack=0.01, decay=0.12, sustain=0.55, release=0.18):
    if t < attack:
        return t / max(attack, 0.001)
    if t < attack + decay:
        ratio = (t - attack) / max(decay, 0.001)
        return 1 + (sustain - 1) * ratio
    if t > duration - release:
        return max(0, sustain * (duration - t) / max(release, 0.001))
    return sustain


def fade_loop(t, duration, fade=0.35):
    return min(1.0, max(0.0, t / max(fade, 0.001)), max(0.0, (duration - t) / max(fade, 0.001)))


def sine(freq, t, phase=0.0):
    return math.sin(2 * math.pi * freq * t + phase)


def tri(freq, t):
    return 2 * abs(2 * ((freq * t) % 1) - 1) - 1


def sweep(start, end, t, duration):
    ratio = min(1.0, max(0.0, t / max(duration, 0.001)))
    return start + (end - start) * ratio


def note(freq, t, start, duration, decay=5.0, amount=1.0):
    local = t - start
    if local < 0 or local > duration:
        return 0.0
    return sine(freq, local) * env_exp(local, decay) * amount


def pulse(t, rate, duty=0.5):
    return 1.0 if (t * rate) % 1 < duty else 0.0


def noise():
    return random.uniform(-1.0, 1.0)


def render(duration, fn, gain=0.85):
    total = max(1, int(duration * SAMPLE_RATE))
    data = array('h')
    for index in range(total):
        t = index / SAMPLE_RATE
        value = clamp(fn(t) * gain)
        data.append(int(value * 32767))
    return data


def write_wav(path, data):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), 'wb') as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(SAMPLE_RATE)
        wav.writeframes(data.tobytes())


def preset_coin():
    def fn(t):
        first = sine(1568, t) * env_exp(t, 18)
        second_t = max(0.0, t - 0.055)
        second = sine(2349, second_t) * env_exp(second_t, 20) if t >= 0.055 else 0
        shimmer = sine(3136, t) * env_exp(t, 26) * 0.25
        return first * 0.55 + second * 0.45 + shimmer
    return 0.32, fn


def preset_coin_big():
    def fn(t):
        base = sine(784, t) * env_exp(t, 7) * 0.35
        sparkle = sine(1568, t) * env_exp(t, 11) * 0.35
        chime_t = max(0.0, t - 0.08)
        chime = sine(2093, chime_t) * env_exp(chime_t, 9) * 0.5 if t >= 0.08 else 0
        return base + sparkle + chime
    return 0.55, fn


def preset_ui_click():
    def fn(t):
        return sine(1200, t) * env_exp(t, 42) * 0.45 + noise() * env_exp(t, 80) * 0.12
    return 0.08, fn


def preset_ui_click_soft():
    def fn(t):
        return sine(980, t) * env_exp(t, 34) * 0.26 + sine(1470, t) * env_exp(t, 48) * 0.12 + noise() * env_exp(t, 96) * 0.05
    return 0.09, fn


def preset_ui_start_gold():
    coin_duration, coin_fn = preset_coin_big()
    def fn(t):
        rise = note(659, t, 0, 0.34, 8, 0.24) + note(988, t, 0.055, 0.32, 7, 0.22) + note(1319, t, 0.11, 0.36, 6, 0.18)
        coin = coin_fn(t - 0.12) * 0.58 if 0.12 <= t <= 0.12 + coin_duration else 0
        return rise + coin
    return 0.72, fn


def preset_coin_fly_loop():
    def fn(t):
        tick_a = sine(1760, t) * env_exp(t % 0.115, 42) * 0.16
        tick_b = sine(2349, t) * env_exp((t + 0.055) % 0.115, 46) * 0.12
        shimmer = sine(3136, t) * 0.035 + sine(2637, t, 0.4) * 0.025
        return tick_a + tick_b + shimmer
    return 1.15, fn


def preset_reward_claim_gold():
    def fn(t):
        body = note(523, t, 0, 0.7, 4.5, 0.18) + note(784, t, 0.07, 0.68, 4.2, 0.2) + note(1047, t, 0.15, 0.72, 4.0, 0.24)
        sparkle = sum(note(freq, t, start, 0.34, 10, 0.09) for start, freq in [(0.0, 1568), (0.06, 2093), (0.13, 2637), (0.24, 3136)])
        return body + sparkle
    return 0.92, fn


def preset_warning():
    def fn(t):
        active = pulse(t, 8, 0.55)
        return sine(880, t) * active * env_exp(t % 0.25, 7) * 0.42 + sine(440, t) * 0.18
    return 0.9, fn


def preset_fish_tide_warning():
    def fn(t):
        rise = sine(sweep(260, 980, t, 1.15), t) * min(1.0, t / 0.65) * 0.24
        bell = sine(1175, t) * pulse(t, 4.0, 0.35) * env_exp(t % 0.25, 7) * 0.32
        water = noise() * min(0.22, t * 0.12)
        return rise + bell + water
    return 1.4, fn


def preset_fish_tide_start():
    def fn(t):
        rush = noise() * env_adsr(t, 1.65, 0.02, 0.4, 0.26, 0.55) * 0.32
        swell = sine(sweep(130, 520, t, 0.9), t) * env_adsr(t, 1.65, 0.02, 0.25, 0.2, 0.55) * 0.36
        bells = note(932, t, 0.58, 0.65, 6, 0.2) + note(1397, t, 0.72, 0.52, 7, 0.16)
        return rush + swell + bells
    return 1.65, fn


def preset_fish_tide():
    return preset_fish_tide_start()


def preset_boss_phase_shift():
    def fn(t):
        boom = sine(sweep(92, 48, t, 0.6), t) * env_exp(t, 3.5) * 0.48
        scrape = noise() * env_exp(t, 9) * 0.14
        alarm = sine(392, t) * pulse(t, 5, 0.42) * env_exp(t % 0.2, 6) * 0.18
        return boom + scrape + alarm
    return 0.92, fn


def preset_boss_weakness_open():
    def fn(t):
        open_tone = sine(sweep(520, 1568, t, 0.45), t) * env_exp(t, 4.8) * 0.25
        lock = note(1976, t, 0.16, 0.38, 12, 0.18) + note(2637, t, 0.23, 0.34, 13, 0.12)
        air = noise() * env_exp(t, 12) * 0.08
        return open_tone + lock + air
    return 0.68, fn


def preset_fire_light():
    def fn(t):
        freq = sweep(520, 190, t, 0.18)
        body = sine(freq, t) * env_exp(t, 16) * 0.42
        burst = noise() * env_exp(t, 36) * 0.28
        return body + burst
    return 0.22, fn


def preset_fire_heavy():
    def fn(t):
        freq = sweep(180, 75, t, 0.28)
        body = sine(freq, t) * env_exp(t, 8) * 0.55
        crack = noise() * env_exp(t, 24) * 0.32
        whine = sine(sweep(900, 360, t, 0.28), t) * env_exp(t, 12) * 0.18
        return body + crack + whine
    return 0.36, fn


def preset_hit():
    def fn(t):
        pop = noise() * env_exp(t, 45) * 0.32
        tone = sine(320, t) * env_exp(t, 24) * 0.3
        return pop + tone
    return 0.14, fn


def preset_hit_shield():
    def fn(t):
        clank = sine(760, t) * env_exp(t, 28) * 0.3 + sine(1140, t) * env_exp(t, 36) * 0.17
        shell = noise() * env_exp(t, 46) * 0.14
        return clank + shell
    return 0.22, fn


def preset_shield_break_bright():
    def fn(t):
        crack = noise() * env_exp(t, 20) * 0.18
        shards = note(1175, t, 0.02, 0.36, 12, 0.18) + note(1760, t, 0.08, 0.34, 14, 0.15) + note(2349, t, 0.15, 0.3, 16, 0.12)
        low = sine(180, t) * env_exp(t, 9) * 0.2
        return crack + shards + low
    return 0.52, fn


def preset_rare_fish_appear():
    def fn(t):
        shimmer = sine(sweep(740, 1976, t, 0.75), t) * env_adsr(t, 1.1, 0.02, 0.2, 0.22, 0.45) * 0.24
        twinkle = note(1568, t, 0.18, 0.32, 10, 0.15) + note(2349, t, 0.38, 0.34, 9, 0.13)
        return shimmer + twinkle
    return 1.1, fn


def preset_activity_target_tick():
    def fn(t):
        return note(880, t, 0, 0.18, 24, 0.24) + note(1320, t, 0.045, 0.16, 28, 0.12)
    return 0.2, fn


def preset_multiplier_up():
    def fn(t):
        return sine(sweep(440, 1320, t, 0.34), t) * env_exp(t, 7) * 0.28 + note(1760, t, 0.18, 0.25, 16, 0.12)
    return 0.42, fn


def preset_multiplier_down():
    def fn(t):
        return sine(sweep(900, 330, t, 0.28), t) * env_exp(t, 8) * 0.24 + note(220, t, 0.09, 0.3, 10, 0.1)
    return 0.38, fn


def preset_low_coin_risk():
    def fn(t):
        return sine(330, t) * pulse(t, 3.3, 0.5) * env_exp(t % 0.3, 8) * 0.26 + sine(165, t) * 0.08
    return 1.0, fn


def preset_capture():
    coin_duration, coin_fn = preset_coin()
    def fn(t):
        bubble = sine(sweep(230, 620, t, 0.18), t) * env_exp(t, 16) * 0.36
        pop = noise() * env_exp(t, 36) * 0.16
        coin_t = max(0.0, t - 0.12)
        coin = coin_fn(coin_t) * 0.9 if t >= 0.12 and coin_t <= coin_duration else 0
        return bubble + pop + coin
    return 0.48, fn


def preset_boss_capture():
    coin_duration, coin_fn = preset_coin_big()
    def fn(t):
        boom = sine(72, t) * env_exp(t, 4.5) * 0.55
        impact = noise() * env_exp(t, 12) * 0.22
        fanfare = sine(523, t) * env_exp(t, 3) * 0.18 + sine(784, t) * env_exp(t, 3) * 0.16
        coin_t = max(0.0, t - 0.22)
        coins = coin_fn(coin_t) * 0.75 if t >= 0.22 and coin_t <= coin_duration else 0
        return boom + impact + fanfare + coins
    return 1.05, fn


def preset_combo_10_arcade():
    def fn(t):
        fanfare = note(659, t, 0, 0.7, 5, 0.2) + note(988, t, 0.07, 0.72, 5, 0.19) + note(1319, t, 0.15, 0.68, 5, 0.17)
        hit = sine(95, t) * env_exp(t, 5) * 0.25 + noise() * env_exp(t, 18) * 0.08
        shine = note(2093, t, 0.38, 0.46, 10, 0.12) + note(2637, t, 0.48, 0.4, 12, 0.1)
        return fanfare + hit + shine
    return 0.95, fn


def preset_settlement_summary():
    def fn(t):
        base = note(392, t, 0, 1.1, 3.6, 0.12) + note(523, t, 0.18, 1.0, 3.6, 0.14) + note(784, t, 0.36, 0.9, 3.8, 0.16)
        coins = sum(note(1568 + (index % 3) * 220, t, 0.55 + index * 0.08, 0.28, 15, 0.06) for index in range(8))
        return base + coins
    return 1.55, fn


def loop_chord(t, freqs, duration, gain=0.12, lfo=0.08):
    wobble = 1 + sine(lfo, t) * 0.015
    return sum(sine(freq * wobble, t, index * 0.7) for index, freq in enumerate(freqs)) * gain / max(1, len(freqs))


def sparse_melody(t, notes, bar=4.0, amount=0.12):
    local = t % bar
    total = 0.0
    for start, freq in notes:
        total += note(freq, local, start, 0.8, 3.5, amount)
    return total


def preset_reef_arcade_loop():
    duration = 24.0
    notes = [(0.2, 784), (1.4, 988), (2.6, 1175), (3.2, 988)]
    def fn(t):
        bed = loop_chord(t, [196, 247, 294, 392], duration, 0.23, 0.05)
        melody = sparse_melody(t, notes, 4.0, 0.18)
        bubbles = noise() * 0.018 + sine(1760, t) * pulse(t, 1.5, 0.06) * env_exp((t % 0.66), 22) * 0.05
        return (bed + melody + bubbles) * fade_loop(t, duration, 0.6)
    return duration, fn


def preset_reef_bubbles_loop():
    duration = 18.0
    def fn(t):
        bubble_a = sine(720 + 50 * sine(0.3, t), t) * pulse(t, 0.85, 0.08) * env_exp(t % 1.17, 18) * 0.12
        bubble_b = sine(1040 + 80 * sine(0.22, t), t) * pulse(t + 0.31, 1.35, 0.045) * env_exp((t + 0.31) % 0.74, 22) * 0.08
        water = noise() * 0.045 + sine(82, t) * 0.025
        return (bubble_a + bubble_b + water) * fade_loop(t, duration, 0.55)
    return duration, fn


def preset_wreck_treasure_tension_loop():
    duration = 28.0
    notes = [(0.5, 440), (2.0, 523), (3.25, 659), (5.0, 523)]
    def fn(t):
        drone = loop_chord(t, [98, 147, 196], duration, 0.26, 0.035)
        pulse_tone = sine(196, t) * pulse(t, 1.2, 0.22) * 0.08
        melody = sparse_melody(t, notes, 7.0, 0.12)
        creak = noise() * pulse(t + 0.45, 0.22, 0.08) * env_exp((t + 0.45) % 4.55, 3) * 0.08
        return (drone + pulse_tone + melody + creak) * fade_loop(t, duration, 0.7)
    return duration, fn


def preset_wreck_creak_loop():
    duration = 20.0
    def fn(t):
        wood = sine(120 + 18 * sine(0.18, t), t) * pulse(t, 0.18, 0.28) * env_adsr(t % 5.55, 5.55, 0.04, 1.2, 0.2, 2.2) * 0.12
        chain = sine(680, t) * pulse(t + 0.7, 0.35, 0.04) * env_exp((t + 0.7) % 2.85, 7) * 0.08
        water = noise() * 0.035
        return (wood + chain + water) * fade_loop(t, duration, 0.6)
    return duration, fn


def preset_abyss_boss_pressure_loop():
    duration = 30.0
    def fn(t):
        low = loop_chord(t, [49, 73.5, 98], duration, 0.34, 0.025)
        heartbeat = sine(72, t) * pulse(t, 0.85, 0.08) * env_exp(t % 1.17, 6) * 0.24
        alarm = sine(294 + 6 * sine(0.11, t), t) * pulse(t + 0.25, 0.42, 0.22) * 0.06
        hiss = noise() * 0.028
        return (low + heartbeat + alarm + hiss) * fade_loop(t, duration, 0.8)
    return duration, fn


def preset_abyss_low_drone_loop():
    duration = 24.0
    def fn(t):
        drone = loop_chord(t, [41, 55, 82], duration, 0.38, 0.02)
        current = noise() * 0.04 + sine(0.6, t) * noise() * 0.018
        far = sine(164, t) * pulse(t + 1.2, 0.16, 0.12) * env_exp((t + 1.2) % 6.25, 2.5) * 0.07
        return (drone + current + far) * fade_loop(t, duration, 0.8)
    return duration, fn


def preset_kelp_soft_current_loop():
    duration = 24.0
    def fn(t):
        bed = loop_chord(t, [146.8, 220, 293.6, 440], duration, 0.2, 0.04)
        sway = sine(0.25, t) * sine(660, t) * 0.035
        melody = sparse_melody(t, [(0.3, 587), (1.7, 740), (3.1, 880)], 5.0, 0.11)
        return (bed + sway + melody + noise() * 0.018) * fade_loop(t, duration, 0.7)
    return duration, fn


def preset_kelp_sway_loop():
    duration = 18.0
    def fn(t):
        return (noise() * 0.035 + sine(70 + 8 * sine(0.2, t), t) * 0.05 + sine(0.33, t) * 0.025) * fade_loop(t, duration, 0.55)
    return duration, fn


def preset_ruins_rune_pulse_loop():
    duration = 28.0
    def fn(t):
        bed = loop_chord(t, [130.8, 196, 261.6, 392], duration, 0.22, 0.03)
        rune = sine(523 + 20 * sine(0.09, t), t) * pulse(t, 0.5, 0.16) * env_exp(t % 2.0, 2.8) * 0.12
        sparkle = sine(1568, t) * pulse(t + 0.6, 0.75, 0.04) * env_exp((t + 0.6) % 1.33, 13) * 0.05
        return (bed + rune + sparkle) * fade_loop(t, duration, 0.7)
    return duration, fn


def preset_rune_energy_loop():
    duration = 20.0
    def fn(t):
        hum = loop_chord(t, [196, 261.6, 392], duration, 0.18, 0.04)
        pulse_noise = noise() * pulse(t, 0.6, 0.18) * 0.045
        return (hum + pulse_noise + sine(880, t) * 0.025) * fade_loop(t, duration, 0.6)
    return duration, fn


PRESETS = {
    'coin': preset_coin,
    'coin_big': preset_coin_big,
    'ui_click': preset_ui_click,
    'ui_click_soft': preset_ui_click_soft,
    'ui_start_gold': preset_ui_start_gold,
    'coin_fly_loop': preset_coin_fly_loop,
    'reward_claim_gold': preset_reward_claim_gold,
    'warning': preset_warning,
    'fish_tide_warning': preset_fish_tide_warning,
    'fish_tide_start': preset_fish_tide_start,
    'fish_tide': preset_fish_tide,
    'boss_phase_shift': preset_boss_phase_shift,
    'boss_weakness_open': preset_boss_weakness_open,
    'fire_light': preset_fire_light,
    'fire_heavy': preset_fire_heavy,
    'hit': preset_hit,
    'hit_shield': preset_hit_shield,
    'shield_break_bright': preset_shield_break_bright,
    'rare_fish_appear': preset_rare_fish_appear,
    'activity_target_tick': preset_activity_target_tick,
    'multiplier_up': preset_multiplier_up,
    'multiplier_down': preset_multiplier_down,
    'low_coin_risk': preset_low_coin_risk,
    'capture': preset_capture,
    'boss_capture': preset_boss_capture,
    'combo_10_arcade': preset_combo_10_arcade,
    'settlement_summary': preset_settlement_summary,
    'reef_arcade_loop': preset_reef_arcade_loop,
    'reef_bubbles_loop': preset_reef_bubbles_loop,
    'wreck_treasure_tension_loop': preset_wreck_treasure_tension_loop,
    'wreck_creak_loop': preset_wreck_creak_loop,
    'abyss_boss_pressure_loop': preset_abyss_boss_pressure_loop,
    'abyss_low_drone_loop': preset_abyss_low_drone_loop,
    'kelp_soft_current_loop': preset_kelp_soft_current_loop,
    'kelp_sway_loop': preset_kelp_sway_loop,
    'ruins_rune_pulse_loop': preset_ruins_rune_pulse_loop,
    'rune_energy_loop': preset_rune_energy_loop,
}


def main():
    parser = argparse.ArgumentParser(description='Generate simple procedural WAV SFX for the fishing game.')
    parser.add_argument('--preset', choices=sorted(PRESETS), required=True)
    parser.add_argument('--output', required=True)
    parser.add_argument('--gain', type=float, default=0.85)
    parser.add_argument('--seed', type=int, default=260521)
    args = parser.parse_args()

    random.seed(args.seed)
    duration, fn = PRESETS[args.preset]()
    write_wav(args.output, render(duration, fn, args.gain))
    print(f'generated {args.preset} -> {args.output}')


if __name__ == '__main__':
    main()
