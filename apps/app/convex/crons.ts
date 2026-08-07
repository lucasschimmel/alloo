import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.daily(
	"expire sanctions and purge expired audit events",
	{ hourUTC: 3, minuteUTC: 15 },
	internal.audit.expireAndPurge,
);

export default crons;
