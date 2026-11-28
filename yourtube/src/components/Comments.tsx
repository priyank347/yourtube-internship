import React, { useEffect, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Textarea } from "./ui/textarea";
import { Button } from "./ui/button";
import { formatDistanceToNow } from "date-fns";
import { ThumbsUp, ThumbsDown } from "lucide-react";
import { toast } from "sonner";
import { useUser } from "@/lib/AuthContext";
import axiosInstance from "@/lib/axiosinstance";

interface Comment {
  _id: string;
  videoid: string;
  userid: string;
  commentbody: string;
  usercommented: string;
  commentedon: string;
  userimage?: string;
  location?: string;
  edited?: boolean;
  likes?: string[];
  dislikes?: string[];
}

const Comments = ({ videoId }: any) => {
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [sort, setSort] = useState("newest");
  const { user } = useUser();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadComments();
  }, [videoId, sort]);

  const loadComments = async () => {
    try {
      const res = await axiosInstance.get(`/comment/${videoId}?sort=${sort}`);
      setComments(res.data);
    } catch (error) {
      console.log(error);
    } finally {
      setLoading(false);
    }
  };

  // backend ka error message nikalne ke liye
  const showError = (error: any) => {
    toast.error(error?.response?.data?.message || "Something went wrong");
  };

  if (loading) {
    return <div>Loading comments...</div>;
  }

  const handleSubmitComment = async () => {
    if (!user || !newComment.trim()) return;
    setIsSubmitting(true);
    try {
      await axiosInstance.post("/comment/postcomment", {
        videoid: videoId,
        userid: user._id,
        commentbody: newComment,
        usercommented: user.name,
        userimage: user.image || "",
        location: "Unknown",
      });
      setNewComment("");
      await loadComments(); // asli data (asli _id ke saath) dobara laao
    } catch (error) {
      showError(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (comment: Comment) => {
    setEditingCommentId(comment._id);
    setEditText(comment.commentbody);
  };

  const handleUpdateComment = async () => {
    if (!editText.trim() || !user) return;
    try {
      await axiosInstance.post(`/comment/editcomment/${editingCommentId}`, {
        commentbody: editText,
        userid: user._id,
      });
      setEditingCommentId(null);
      setEditText("");
      await loadComments();
    } catch (error) {
      showError(error);
    }
  };

  const handleDelete = async (id: string) => {
    if (!user) return;
    try {
      // axios.delete me body "data" ke andar jaati hai
      await axiosInstance.delete(`/comment/deletecomment/${id}`, {
        data: { userid: user._id },
      });
      await loadComments();
    } catch (error) {
      showError(error);
    }
  };

  const handleReaction = async (id: string, type: "like" | "dislike") => {
    if (!user) {
      toast.error("Please sign in first");
      return;
    }
    try {
      await axiosInstance.post(`/comment/${type}/${id}`, { userid: user._id });
      await loadComments();
    } catch (error) {
      showError(error);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-6">
        <h2 className="text-xl font-semibold">{comments.length} Comments</h2>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="border rounded px-2 py-1 text-sm"
        >
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
          <option value="liked">Most liked</option>
          <option value="relevant">Most relevant</option>
        </select>
      </div>

      {user && (
        <div className="flex gap-4">
          <Avatar className="w-10 h-10">
            <AvatarImage src={user.image || ""} />
            <AvatarFallback>{user.name?.[0] || "U"}</AvatarFallback>
          </Avatar>
          <div className="flex-1 space-y-2">
            <Textarea
              placeholder="Add a comment..."
              value={newComment}
              onChange={(e: any) => setNewComment(e.target.value)}
              className="min-h-[80px] resize-none border-0 border-b-2 rounded-none focus-visible:ring-0"
            />
            <div className="flex gap-2 justify-end">
              <Button
                variant="ghost"
                onClick={() => setNewComment("")}
                disabled={!newComment.trim()}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSubmitComment}
                disabled={!newComment.trim() || isSubmitting}
              >
                Comment
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {comments.length === 0 ? (
          <p className="text-sm text-gray-500 italic">
            No comments yet. Be the first to comment!
          </p>
        ) : (
          comments.map((comment) => {
            const likes = comment.likes || [];
            const dislikes = comment.dislikes || [];
            const iLiked = !!user && likes.includes(user._id);
            const iDisliked = !!user && dislikes.includes(user._id);
            return (
              <div key={comment._id} className="flex gap-4">
                <Avatar className="w-10 h-10">
                  <AvatarImage src={comment.userimage || ""} />
                  <AvatarFallback>{comment.usercommented?.[0]}</AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="font-medium text-sm">
                      {comment.usercommented}
                    </span>
                    <span className="text-xs text-gray-600">
                      {formatDistanceToNow(new Date(comment.commentedon))} ago
                    </span>
                    {comment.location && comment.location !== "Unknown" && (
                      <span className="text-xs text-gray-500">
                        • {comment.location}
                      </span>
                    )}
                    {comment.edited && (
                      <span className="text-xs text-gray-500">(edited)</span>
                    )}
                  </div>

                  {editingCommentId === comment._id ? (
                    <div className="space-y-2">
                      <Textarea
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                      />
                      <div className="flex gap-2 justify-end">
                        <Button
                          onClick={handleUpdateComment}
                          disabled={!editText.trim()}
                        >
                          Save
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() => {
                            setEditingCommentId(null);
                            setEditText("");
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm">{comment.commentbody}</p>
                      <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
                        <button
                          className="flex items-center gap-1"
                          onClick={() => handleReaction(comment._id, "like")}
                        >
                          <ThumbsUp
                            className={`w-4 h-4 ${
                              iLiked ? "fill-black text-black" : ""
                            }`}
                          />
                          {likes.length}
                        </button>
                        <button
                          className="flex items-center gap-1"
                          onClick={() => handleReaction(comment._id, "dislike")}
                        >
                          <ThumbsDown
                            className={`w-4 h-4 ${
                              iDisliked ? "fill-black text-black" : ""
                            }`}
                          />
                          {dislikes.length}
                        </button>
                        {comment.userid === user?._id && (
                          <>
                            <button onClick={() => handleEdit(comment)}>
                              Edit
                            </button>
                            <button onClick={() => handleDelete(comment._id)}>
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default Comments;