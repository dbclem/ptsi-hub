# Cinématique du point et modélisations (Exemple)

> **Thème** : Mécanique

---

## 1. Vecteurs position, vitesse et accélération

Dans un référentiel $\mathcal{R}$, le mouvement d'un point $M$ est décrit par son vecteur position $\overrightarrow{OM}(t)$ :

$$
\vec{v}(M/\mathcal{R}) = \left.\frac{\mathrm{d}\overrightarrow{OM}}{\mathrm{d}t}\right|_{\mathcal{R}}, \qquad
\vec{a}(M/\mathcal{R}) = \left.\frac{\mathrm{d}\vec{v}}{\mathrm{d}t}\right|_{\mathcal{R}}.
$$

---

## 2. Coordonnées cylindriques

En base cylindrique $(\vec{u}_r, \vec{u}_\theta, \vec{u}_z)$ :

$$
\vec{v} = \dot{r}\,\vec{u}_r + r\dot{\theta}\,\vec{u}_\theta + \dot{z}\,\vec{u}_z.
$$

- **Démonstration** : en dérivant $\overrightarrow{OM} = r\vec{u}_r + z\vec{u}_z$ et en utilisant $\frac{\mathrm{d}\vec{u}_r}{\mathrm{d}t} = \dot{\theta}\vec{u}_\theta$, on obtient directement l'expression de $\vec{v}$.

---

## 3. Trajectoire hélicoïdale 3D

:::interactive{id="cinematique-3d"}

---

## 4. Aperçu oscillateur amorti

Pour un système linéaire amorti de pulsation propre $\omega_0$ et facteur de qualité $Q$ :

:::interactive{id="oscillateur-amorti"}

---

## 5. Aperçu optique géométrique

Relation de conjugaison de Descartes pour une lentille mince de focale $f'$ : $\dfrac{1}{\overline{OA'}} - \dfrac{1}{\overline{OA}} = \dfrac{1}{f'}$.

:::interactive{id="optique-lentille"}

---

## 6. Aperçu géométrie moléculaire VSEPR

:::interactive{id="vsepr-3d"}
