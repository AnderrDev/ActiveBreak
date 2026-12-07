import { BreakVideo } from "./BreakVideo.js";

export interface BreakVideoPort {
    // Deactivates the current active video of the break (if any) and saves the new one,
    // in a single transaction. Returns the id of the new video and the replaced one
    replaceActiveVideo(video: Omit<BreakVideo, "id" | "active" | "uploadedAt">): Promise<{ id: number; replaced: BreakVideo | null }>;
    getVideoById(id: number): Promise<BreakVideo | null>;
    getActiveVideoByBreakId(breakId: number): Promise<BreakVideo | null>;
    // Logical delete
    deactivateVideo(id: number): Promise<boolean>;
}
