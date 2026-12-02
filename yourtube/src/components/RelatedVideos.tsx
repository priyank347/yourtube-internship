import { useState } from "react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { fmtDuration } from "./videocard";

function RelatedItem({ video }: any) {
  const [duration, setDuration] = useState(0);
  const path = String(video?.filepath || "").replace(/\\/g, "/");
  return (
    <Link href={`/watch/${video._id}`} className="flex gap-2 group">
      <div className="relative w-40 aspect-video bg-gray-100 rounded overflow-hidden flex-shrink-0">
        <video
          src={`${process.env.BACKEND_URL}/${path}#t=0.5`}
          preload="metadata"
          muted
          playsInline
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
        />
        {duration > 0 && (
          <div className="absolute bottom-1 right-1 bg-black/80 text-white text-xs px-1 rounded">
            {fmtDuration(duration)}
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <h3 className="font-medium text-sm line-clamp-2 group-hover:text-blue-600">
          {video.videotitle}
        </h3>
        <p className="text-xs text-gray-600 mt-1">{video.videochanel}</p>
        <p className="text-xs text-gray-600">
          {video.views.toLocaleString()} views •{" "}
          {formatDistanceToNow(new Date(video.createdAt))} ago
        </p>
      </div>
    </Link>
  );
}

export default function RelatedVideos({ videos }: any) {
  return (
    <div className="space-y-2">
      {(videos || []).map((video: any) => (
        <RelatedItem key={video._id} video={video} />
      ))}
    </div>
  );
}