# Orbit Lab

Four planets start in the same place, at the same speed, under the same gravity.
Each one is moved by a different numerical method. Which ones stay in orbit?

## Run it

Open `index.html` in a browser. There is nothing to install.

To run the physics tests, install [Node.js](https://nodejs.org) and use:

    node --test

## What it shows

A computer can't move a planet smoothly. It takes small steps in time, and each
step has a small error. This project compares four ways of taking those steps:

- **Euler:** the simplest method
- **Symplectic Euler:** the same two updates, in the other order
- **Verlet:** half a velocity change, a full move, then the other half
- **Runge-Kutta 4 (RK4):** a weighted average of four slopes

A real orbit keeps the same energy forever, so the energy error shows how far
each method has gone wrong.

## Results

Starting speed: 0.80 of the speed needed for a circular orbit.

| Method | Miss after 1 orbit (100 steps) | Miss after 1 orbit (400 steps) | 1,000 years with 10-day steps |
| --- | --- | --- | --- |
| Euler | 230 million km | 92 million km | Escaped in year 26 |
| Symplectic Euler | 1.6 million km | 99,000 km | Still in orbit |
| Verlet | 1.4 million km | 86,000 km | Still in orbit |
| RK4 | 3,900 km | 12 km | Escaped in year 43 |

RK4 is far more accurate over one orbit. Over a long time with big steps, its
small errors add up and it loses the planet. Symplectic Euler and Verlet are less
accurate, but their energy error goes up and down instead of building up.

### How long does RK4 last?

Same starting speed, testing up to 1,000 years:

| Time step | RK4 keeps its planet for |
| --- | --- |
| 5.3 days | over 1,000 years |
| 6 days | 565 years |
| 8 days | 133 years |
| 10 days | 43 years |
| 15 days | 6 years |

The survival time is close to 1 / (time step)^5, so halving the step makes RK4
last about 32 times longer. Verlet lasted all 1,000 years at every step size
tested, up to 20 days.

## Limits

- Only the Sun pulls on the planets, and the Sun doesn't move.
- There is no relativity.
- "Still in orbit" doesn't mean exact. With big steps, Verlet's ellipse slowly
  turns, which a real one wouldn't do here.
- The escape years depend on the step size and starting speed.

## Files

- `physics.js`: gravity, energy, the exact orbit and the four methods
- `app.js`: controls, drawing and the results table
- `tests/physics.test.js`: tests for the physics
- `index.html`: the page

## Credits

By Ishant Kotur.
