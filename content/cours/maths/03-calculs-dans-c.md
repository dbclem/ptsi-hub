# Nombres complexes et géométrie (Exemple)

> **Thème** : Algèbre

---

## 1. Forme algébrique et forme exponentielle

Tout nombre complexe non nul $z = x + iy$ ($x, y \in \mathbb{R}$) s'écrit sous forme exponentielle :

$$
z = r e^{i\theta}, \quad r = |z| = \sqrt{x^2 + y^2}, \quad \theta \equiv \arg(z) \pmod{2\pi}.
$$

- **Formules d'Euler** : $\cos\theta = \dfrac{e^{i\theta} + e^{-i\theta}}{2}$ et $\sin\theta = \dfrac{e^{i\theta} - e^{-i\theta}}{2i}$.

---

## 2. Transformations géométriques du plan

L'application $z \mapsto az + b$ ($a \in \mathbb{C}^*$, $b \in \mathbb{C}$) représente une translation ($a = 1$), une homothétie ($a \in \mathbb{R}^* \setminus \{1\}$) ou une rotation ($|a| = 1$, $a \neq 1$).

:::interactive{id="plan-complexe-transformations"}
