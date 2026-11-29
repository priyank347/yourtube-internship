import Comments from "@/components/Comments";
import RelatedVideos from "@/components/RelatedVideos";
import VideoInfo from "@/components/VideoInfo";
import Videopplayer from "@/components/Videopplayer";
import axiosInstance from "@/lib/axiosinstance";
import { useRouter } from "next/router";
import React, { useEffect, useState } from "react";

const index = () => {
  const router = useRouter();
  const { id } = router.query;
  const [videos, setvideo] = useState<any>(null);
  const [video, setvide] = useState<any>(null);
  const [loading, setloading] = useState(true);
  const [theater, setTheater] = useState(false);

  useEffect(() => {
    const fetchvideo = async () => {
      if (!id || typeof id !== "string") return;
      try {
        const res = await axiosInstance.get("/video/getall");
        const found = res.data?.filter((vid: any) => vid._id === id);
        setvideo(found[0]);
        setvide(res.data);
      } catch (error) {
        console.log(error);
      } finally {
        setloading(false);
      }
    };
    fetchvideo();
  }, [id]);

  if (loading) {
    return <div>Loading..</div>;
  }

  if (!videos) {
    return <div>Video not found</div>;
  }

  const nextVideo = Array.isArray(video)
    ? video.find((v: any) => v._id !== videos._id)
    : null;

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-7xl mx-auto p-2 sm:p-4">
        <div
          className={`grid grid-cols-1 gap-6 ${
            theater ? "" : "lg:grid-cols-3"
          }`}
        >
          <div className={`space-y-4 min-w-0 ${theater ? "" : "lg:col-span-2"}`}>
            <Videopplayer
              video={videos}
              nextVideo={nextVideo}
              theater={theater}
              onTheaterChange={setTheater}
            />
            <VideoInfo video={videos} />
            <Comments videoId={id} />
          </div>
          <div className="space-y-4 min-w-0">
            <RelatedVideos videos={video} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default index;