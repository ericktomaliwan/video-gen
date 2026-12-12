export type JobStatus = "processing" | "completed" | "failed";

export type JobImage = {
  role: "reference";
  /** File name inside storage/images. */
  file: string;
};

export type Job = {
  id: string;
  predictionId: string;
  modelKey: string;
  /** The exact Atlas model id the request was sent to. */
  modelId: string;
  modelLabel: string;
  prompt: string;
  resolution: string;
  duration: number;
  audio: boolean;
  estimatedCost: number;
  images: JobImage[];
  status: JobStatus;
  error?: string;
  /** File name inside storage/videos, once downloaded. */
  videoFile?: string;
  /** Atlas output URL; may expire, which is why the video is copied locally. */
  remoteVideoUrl?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
};
