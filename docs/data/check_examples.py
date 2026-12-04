"""Reproduce the three teaching records with Python 3, using only its standard library."""
from fractions import Fraction
from math import sqrt


def oscillator():
    step = Fraction(1, 10)
    q, p = 1, 0
    q_next, p_next = q + step * p, p - step * q
    energy_ratio = Fraction(q_next**2 + p_next**2, q**2 + p**2)
    assert energy_ratio == 1 + step**2
    print(f"Oscillator: one Euler step multiplies the energy by {energy_ratio}.")


def binding():
    protein, ligand, kd = 1.0, 1.0, 0.1
    total = protein + ligand + kd
    bound = 2 * protein * ligand / (total + sqrt(total**2 - 4 * protein * ligand))
    exact = bound / protein
    approximate = ligand / (kd + ligand)
    assert abs(kd * bound - (protein - bound) * (ligand - bound)) < 1e-12
    assert approximate - exact > 0.05
    print(f"Binding: approximate {approximate:.6f}, exact {exact:.6f}, difference {approximate-exact:.6f}.")


def collatz():
    longest = (0, 1)
    for start in range(1, 1001):
        n = start
        for steps in range(1001):
            if n == 1:
                break
            n = n // 2 if n % 2 == 0 else 3 * n + 1
        else:
            raise ValueError(f"Step budget exhausted at starting integer {start}")
        longest = max(longest, (steps, start))
    assert longest == (178, 871)
    print("Collatz: all 1,000 starts reached 1. Longest path: 178 steps from 871.")


if __name__ == "__main__":
    oscillator()
    binding()
    collatz()
