import React, { useEffect, useState } from "react";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { Button } from "./ui/button";
import {
  Clock,
  Download,
  MoreHorizontal,
  Share,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { useUser, getDeviceId } from "@/lib/AuthContext";
import axiosInstance from "@/lib/axiosinstance";

const VideoInfo = ({ video }: any) => {
  const [likeBusy, setLikeBusy] = useState(false);
  const [likes, setlikes] = useState(video.Like || 0);
  const [dislikes, setDislikes] = useState(video.Dislike || 0);
  const [isLiked, setIsLiked] = useState(false);
  const [isDisliked, setIsDisliked] = useState(false);
  const [showFullDescription, setShowFullDescription] = useState(false);
  const { user } = useUser();
  const [isWatchLater, setIsWatchLater] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  useEffect(() => {
    setlikes(video.Like || 0);
    setDislikes(video.Dislike || 0);
    setIsLiked(false);
    setIsDisliked(false);
  }, [video]);

  useEffect(() => {
    try {
      const list = JSON.parse(localStorage.getItem("yt-subs") || "[]");
      setSubscribed(list.includes(video.uploader || video.videochanel));
    } catch { }
  }, [video]);

  useEffect(() => {
    const handleviews = async () => {
      if (user) {
        try {
          return await axiosInstance.post(`/history/${video._id}`, {
            userId: user?._id,
          });
        } catch (error) {
          return console.log(error);
        }
      } else {
        return await axiosInstance.post(`/history/views/${video?._id}`);
      }
    };
    handleviews();
  }, [user]);

  const handleLike = async () => {
    if (!user || likeBusy) return;
    setLikeBusy(true);
    try {
      const res = await axiosInstance.post(`/like/${video._id}`, {
        userId: user?._id,
      });
      setlikes(res.data.likes);
      setDislikes(res.data.dislikes);
      setIsLiked(res.data.liked);
      if (res.data.liked) setIsDisliked(false);
    } catch (error) {
      console.log(error);
    } finally {
      setLikeBusy(false);
    }
  };

  const handleDislike = async () => {
    if (!user || likeBusy) return;
    setLikeBusy(true);
    try {
      const res = await axiosInstance.post(`/like/dislike/${video._id}`, {
        userId: user?._id,
      });
      setlikes(res.data.likes);
      setDislikes(res.data.dislikes);
      setIsDisliked(res.data.disliked);
      if (res.data.disliked) setIsLiked(false);
    } catch (error) {
      console.log(error);
    } finally {
      setLikeBusy(false);
    }
  };

  const handleSubscribe = () => {
    if (!user) {
      toast.error("Please sign in to subscribe");
      return;
    }
    const key = video.uploader || video.videochanel;
    try {
      const list: string[] = JSON.parse(localStorage.getItem("yt-subs") || "[]");
      const next = list.includes(key) ? list.filter((x) => x !== key) : [...list, key];
      localStorage.setItem("yt-subs", JSON.stringify(next));
      setSubscribed(next.includes(key));
      toast.success(next.includes(key) ? "Subscribed" : "Unsubscribed");
    } catch { }
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: video.videotitle, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Video link copied");
      }
    } catch { }
  };

  const handleWatchLater = async () => {
    try {
      const res = await axiosInstance.post(`/watch/${video._id}`, {
        userId: user?._id,
      });
      if (res.data.watchlater) {
        setIsWatchLater(!isWatchLater);
      } else {
        setIsWatchLater(false);
      }
    } catch (error) {
      console.log(error);
    }
  };

  const handleDownload = async () => {
    if (!user) {
      toast.error("Please sign in to download videos");
      return;
    }
    try {
      const res = await axiosInstance.post("/download/start", {
        userid: user._id,
        videoid: video._id,
        deviceid: getDeviceId(),
      });
      const msg = res.data.repeat
        ? "You already downloaded this video today. It does not use your quota again."
        : `Download started. Remaining today: ${res.data.remaining >= 999 ? "Unlimited" : res.data.remaining
        }`;
      toast.success(msg);
      window.location.href = `${process.env.BACKEND_URL}/download/file/${res.data.token}`;
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Download failed");
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold break-words">{video.videotitle}</h1>

      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar className="w-10 h-10 shrink-0">
            <AvatarFallback>{video.videochanel[0]}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <h3 className="font-medium truncate">{video.videochanel}</h3>
            <p className="text-sm text-gray-600 whitespace-nowrap">1.2M subscribers</p>
          </div>
          <Button
            className="ml-2 shrink-0"
            variant={subscribed ? "secondary" : "default"}
            onClick={handleSubscribe}
          >
            {subscribed ? "Subscribed" : "Subscribe"}
          </Button>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center bg-gray-100 rounded-full">
            <Button
              variant="ghost"
              size="sm"
              className="rounded-l-full"
              onClick={handleLike}
            >
              <ThumbsUp
                className={`w-5 h-5 mr-2 ${isLiked ? "fill-black text-black" : ""
                  }`}
              />
              {likes.toLocaleString()}
            </Button>
            <div className="w-px h-6 bg-gray-300" />
            <Button
              variant="ghost"
              size="sm"
              className="rounded-r-full"
              onClick={handleDislike}
            >
              <ThumbsDown
                className={`w-5 h-5 mr-2 ${isDisliked ? "fill-black text-black" : ""
                  }`}
              />
              {dislikes.toLocaleString()}
            </Button>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className={`bg-gray-100 rounded-full ${isWatchLater ? "text-primary" : ""
              }`}
            onClick={handleWatchLater}
          >
            <Clock className="w-5 h-5 2xl:mr-2" />
            <span className="hidden 2xl:inline">{isWatchLater ? "Saved" : "Watch Later"}</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="bg-gray-100 rounded-full"
            onClick={handleShare}
          >
            <Share className="w-5 h-5 mr-2" />
            Share
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="bg-gray-100 rounded-full"
            onClick={handleDownload}
          >
            <Download className="w-5 h-5 mr-2" />
            Download
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="bg-gray-100 rounded-full"
          >
            <MoreHorizontal className="w-5 h-5" />
          </Button>
        </div>
      </div>
      <div className="bg-gray-100 rounded-lg p-4">
        <div className="flex gap-4 text-sm font-medium mb-2">
          <span>{video.views.toLocaleString()} views</span>
          <span>{formatDistanceToNow(new Date(video.createdAt))} ago</span>
        </div>
        <div className={`text-sm ${showFullDescription ? "" : "line-clamp-3"}`}>
          <p>
            Sample video description. This would contain the actual video
            description from the database.
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="mt-2 p-0 h-auto font-medium"
          onClick={() => setShowFullDescription(!showFullDescription)}
        >
          {showFullDescription ? "Show less" : "Show more"}
        </Button>
      </div>
    </div>
  );
};

export default VideoInfo;