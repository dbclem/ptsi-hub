# Suites numériques (Exemple)

> **Thème** : Analyse

---

## 1. Définitions et convergence

Une suite réelle $(u_n)_{n \in \mathbb{N}}$ converge vers $\ell \in \mathbb{R}$ si :

$$
\forall \varepsilon > 0,\quad \exists n_0 \in \mathbb{N},\quad \forall n \ge n_0,\quad |u_n - \ell| \le \varepsilon.
$$

- **Unicité de la limite** : si $(u_n)$ converge, sa limite est unique. *Preuve* : si $\ell_1 \neq \ell_2$, choisir $\varepsilon = \frac{|\ell_1 - \ell_2|}{3} > 0$ conduit à $|\ell_1 - \ell_2| \le \frac{2}{3}|\ell_1 - \ell_2|$, absurde.
- **Suite convergente bornée** : toute suite convergente est bornée.

> **Méthode** : pour étudier une suite récurrente $u_{n+1} = f(u_n)$, commencer par déterminer un intervalle stable $I$ tel que $f(I) \subset I$.

---

## 2. Critères usuels

| Critère | Hypothèses | Conclusion |
| :--- | :--- | :--- |
| Limite monotone | Croissante et majorée | Converge vers $\sup \{u_n\}$ |
| Encadrement | $v_n \le u_n \le w_n$ et $v_n, w_n \to \ell$ | $u_n \to \ell$ |
| Suites adjacentes | $(u_n) \nearrow$, $(v_n) \searrow$, $v_n - u_n \to 0$ | Même limite finie $\ell$ |

---

## 3. Pièges fréquents

> **Attention** : une suite bornée ne converge pas nécessairement (contre-exemple : $u_n = (-1)^n$).

---

## 4. Ouverture géométrique

Les suites géométriques complexes $z_n = z_0 q^n$ s'interprètent directement dans le plan complexe :

:::interactive{id="plan-complexe"}
