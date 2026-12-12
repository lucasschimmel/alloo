import { createFileRoute } from "@tanstack/react-router";
import { LandingPage } from "../components/landing-page";
import { landingHead } from "../seo";

export const Route = createFileRoute("/")({ component: LandingPage, head: landingHead });
