"use client";

import { useState } from "react";
import { AnimatedView } from "@/components/AnimatedView";
import { BookingFlow } from "@/components/BookingFlow";
import { InfoView } from "@/components/InfoView";
import { LandingView } from "@/components/LandingView";
import {
  type Appointment,
  INITIAL_HOURS,
  SERVICES,
} from "@/lib/booking";

type Screen = "landing" | "info" | "booking";
type Direction = "forward" | "back";

export default function Home() {
  const [screen, setScreen] = useState<Screen>("landing");
  const [direction, setDirection] = useState<Direction>("forward");
  const [appointments, setAppointments] = useState<Appointment[]>([]);

  const goTo = (next: Screen, dir: Direction) => {
    setDirection(dir);
    setScreen(next);
  };

  return (
    <AnimatedView viewKey={screen} direction={direction}>
      {screen === "landing" ? (
        <LandingView onReserve={() => goTo("info", "forward")} />
      ) : null}

      {screen === "info" ? (
        <InfoView
          businessHours={INITIAL_HOURS}
          services={SERVICES}
          bookingOpen={false}
          onBack={() => goTo("landing", "back")}
          onReserve={() => goTo("booking", "forward")}
        />
      ) : null}

      {screen === "booking" ? (
        <BookingFlow
          services={SERVICES}
          businessHours={INITIAL_HOURS}
          appointments={appointments}
          onCreateAppointment={(appointment) =>
            setAppointments((prev) => [...prev, appointment])
          }
          onExit={() => goTo("info", "back")}
        />
      ) : null}
    </AnimatedView>
  );
}
