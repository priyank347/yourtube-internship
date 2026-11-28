import React, { useEffect, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Textarea } from "./ui/textarea";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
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
  parentid?: string | null;
  isdeleted?: boolean;
  editversion?: number;
}

const Comments = ({ videoId }: any) => {
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [sort, setSort] = useState("newest");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [captcha, setCaptcha] = useState<{ id: string; question: string } | null>(null);
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [pending, setPending] = useState<{ text: string; parentid: string | null } | null>(null);
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("spam");
  const [prefLang, setPrefLang] = useState("en");
  const [translations, setTranslations] = useState<Record<string, { text: string; lang: string }>>({});
  const [translatingId, setTranslatingId] = useState<string | null>(null);
  const [city, setCity] = useState("Unknown");

  useEffect(() => {
    loadComments();
  }, [videoId, sort]);

  // user ki city (free IP based). Fail ho to "Unknown" rahega
  useEffect(() => {
    fetch("https://ipapi.co/json/")
      .then((r) => r.json())
      .then((d) => {
        if (d?.city) setCity(d.region ? `${d.city}, ${d.region}` : d.city);
      })
      .catch(() => {});
  }, []);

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

  const showError = (error: any) => {
    toast.error(error?.response?.data?.message || "Something went wrong");
  };

  if (loading) {
    return <div>Loading comments...</div>;
  }

  // @mention ko highlight karna
  const renderBody = (text: string) =>
    text.split(/(@[\w.]+)/g).map((part, i) =>
      part.startsWith("@") && part.length > 1 ? (
        <span key={i} className="text-blue-600 font-medium">
          {part}
        </span>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      )
    );

  // comment ya reply post karna (CAPTCHA support ke saath)
  const postComment = async (
    text: string,
    parentid: string | null,
    cap?: { id: string; answer: string }
  ) => {
    if (!user) return false;
    try {
      await axiosInstance.post("/comment/postcomment", {
        videoid: videoId,
        userid: user._id,
        commentbody: text,
        usercommented: user.name,
        userimage: user.image || "",
        location: city,
        parentid,
        captchaId: cap?.id,
        captchaAnswer: cap?.answer,
      });
      setCaptcha(null);
      setPending(null);
      setCaptchaAnswer("");
      await loadComments();
      return true;
    } catch (error: any) {
      if (error?.response?.status === 428) {
        setCaptcha(error.response.data.captcha);
        setPending({ text, parentid });
        setCaptchaAnswer("");
        toast.error("Please solve the CAPTCHA to continue");
      } else {
        showError(error);
      }
      return false;
    }
  };

  const handleSubmitComment = async () => {
    if (!newComment.trim()) return;
    setIsSubmitting(true);
    const ok = await postComment(newComment, null);
    if (ok) setNewComment("");
    setIsSubmitting(false);
  };

  const handleSubmitReply = async (parentId: string) => {
    if (!replyText.trim()) return;
    setIsSubmitting(true);
    const ok = await postComment(replyText, parentId);
    if (ok) {
      setReplyingTo(null);
      setReplyText("");
    }
    setIsSubmitting(false);
  };

  const handleCaptchaSubmit = async () => {
    if (!captcha || !pending || !captchaAnswer.trim()) return;
    const p = pending;
    const ok = await postComment(p.text, p.parentid, {
      id: captcha.id,
      answer: captchaAnswer.trim(),
    });
    if (ok) {
      if (p.parentid) {
        setReplyingTo(null);
        setReplyText("");
      } else {
        setNewComment("");
      }
    }
  };

  const startReply = (c: Comment) => {
    setReplyingTo(c._id);
    setReplyText(`@${(c.usercommented || "").replace(/\s+/g, "")} `);
  };

  const handleEdit = (comment: Comment) => {
    setEditingCommentId(comment._id);
    setEditText(comment.commentbody);
  };

  const handleUpdateComment = async (comment: Comment) => {
    if (!editText.trim() || !user) return;
    try {
      await axiosInstance.post(`/comment/editcomment/${comment._id}`, {
        commentbody: editText,
        userid: user._id,
        version: comment.editversion || 0,
      });
      setEditingCommentId(null);
      setEditText("");
      await loadComments();
    } catch (error) {
      showError(error);
      await loadComments(); // conflict hone par latest data le aao
    }
  };

  const handleDelete = async (id: string) => {
    if (!user) return;
    try {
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

  const handleTranslate = async (id: string) => {
    if (translations[id]) {
      // dobara dabane par original wapas
      setTranslations((p) => {
        const n = { ...p };
        delete n[id];
        return n;
      });
      return;
    }
    setTranslatingId(id);
    try {
      const res = await axiosInstance.post(`/comment/translate/${id}`, {
        target: prefLang,
      });
      if (res.data.sameLanguage) {
        toast.info("This comment is already in your selected language");
      } else {
        setTranslations((p) => ({
          ...p,
          [id]: { text: res.data.translated, lang: res.data.detected },
        }));
      }
    } catch (error) {
      showError(error);
    } finally {
      setTranslatingId(null);
    }
  };

  const handleReport = async (id: string) => {
    if (!user) {
      toast.error("Please sign in first");
      return;
    }
    try {
      await axiosInstance.post(`/comment/report/${id}`, {
        userid: user._id,
        reason: reportReason,
      });
      toast.success("Thanks. The comment was sent for admin review.");
      setReportingId(null);
      setReportReason("spam");
    } catch (error) {
      showError(error);
    }
  };

  const topLevel = comments.filter((c) => !c.parentid);
  const repliesOf = (id: string) =>
    comments
      .filter((c) => c.parentid === id)
      .sort(
        (a, b) =>
          new Date(a.commentedon).getTime() - new Date(b.commentedon).getTime()
      );

  const renderComment = (comment: Comment, isReply: boolean) => {
    const likes = comment.likes || [];
    const dislikes = comment.dislikes || [];
    const iLiked = !!user && likes.includes(user._id);
    const iDisliked = !!user && dislikes.includes(user._id);
    return (
      <div key={comment._id} className="flex gap-3 sm:gap-4">
        <Avatar className={isReply ? "w-8 h-8" : "w-10 h-10"}>
          <AvatarImage src={comment.userimage || ""} />
          <AvatarFallback>{comment.usercommented?.[0]}</AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="font-medium text-sm">{comment.usercommented}</span>
            <span className="text-xs text-gray-600">
              {formatDistanceToNow(new Date(comment.commentedon))} ago
            </span>
            {comment.location && comment.location !== "Unknown" && (
              <span className="text-xs text-gray-500">• {comment.location}</span>
            )}
            {comment.edited && !comment.isdeleted && (
              <span className="text-xs text-gray-500">(edited)</span>
            )}
          </div>

          {comment.isdeleted ? (
            <p className="text-sm italic text-gray-500">{comment.commentbody}</p>
          ) : editingCommentId === comment._id ? (
            <div className="space-y-2">
              <Textarea
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
              />
              <div className="flex gap-2 justify-end">
                <Button
                  onClick={() => handleUpdateComment(comment)}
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
              <p className="text-sm break-words">{renderBody(comment.commentbody)}</p>

              {translations[comment._id] && (
                <div className="mt-1 text-sm bg-gray-50 border rounded p-2">
                  <p className="break-words">{translations[comment._id].text}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    Translated from {translations[comment._id].lang}. Original
                    comment is shown above.
                  </p>
                </div>
              )}

              <div className="flex items-center gap-4 mt-2 text-sm text-gray-500 flex-wrap">
                <button
                  className="flex items-center gap-1"
                  onClick={() => handleReaction(comment._id, "like")}
                >
                  <ThumbsUp
                    className={`w-4 h-4 ${iLiked ? "fill-black text-black" : ""}`}
                  />
                  {likes.length}
                </button>
                <button
                  className="flex items-center gap-1"
                  onClick={() => handleReaction(comment._id, "dislike")}
                >
                  <ThumbsDown
                    className={`w-4 h-4 ${iDisliked ? "fill-black text-black" : ""}`}
                  />
                  {dislikes.length}
                </button>
                {user && (
                  <button onClick={() => startReply(comment)}>Reply</button>
                )}
                <button
                  onClick={() => handleTranslate(comment._id)}
                  disabled={translatingId === comment._id}
                >
                  {translatingId === comment._id
                    ? "Translating..."
                    : translations[comment._id]
                    ? "Hide translation"
                    : "Translate"}
                </button>
                {user && comment.userid !== user._id && (
                  <button onClick={() => setReportingId(comment._id)}>Report</button>
                )}
                {comment.userid === user?._id && (
                  <>
                    <button onClick={() => handleEdit(comment)}>Edit</button>
                    <button onClick={() => handleDelete(comment._id)}>Delete</button>
                  </>
                )}
              </div>
            </>
          )}

          {reportingId === comment._id && (
            <div className="mt-3 flex items-center gap-2 flex-wrap">
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="border rounded px-2 py-1 text-sm"
              >
                <option value="spam">Spam</option>
                <option value="harassment">Harassment</option>
                <option value="offensive">Offensive content</option>
              </select>
              <Button size="sm" onClick={() => handleReport(comment._id)}>
                Submit report
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setReportingId(null)}>
                Cancel
              </Button>
            </div>
          )}

          {/* reply box */}
          {replyingTo === comment._id && (
            <div className="mt-3 space-y-2">
              <Textarea
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Add a reply..."
              />
              <div className="flex gap-2 justify-end">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setReplyingTo(null);
                    setReplyText("");
                  }}
                >
                  Cancel
                </Button>
                <Button
                  onClick={() =>
                    handleSubmitReply(isReply ? (comment.parentid as string) : comment._id)
                  }
                  disabled={!replyText.trim() || isSubmitting}
                >
                  Reply
                </Button>
              </div>
            </div>
          )}

          {/* replies (sirf top-level comment ke neeche) */}
          {!isReply && repliesOf(comment._id).length > 0 && (
            <div className="mt-4 space-y-4 border-l-2 pl-3 sm:pl-4">
              {repliesOf(comment._id).map((r) => renderComment(r, true))}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 flex-wrap">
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
        <select
          value={prefLang}
          onChange={(e) => {
            setPrefLang(e.target.value);
            setTranslations({});
          }}
          className="border rounded px-2 py-1 text-sm"
          title="Preferred language for translation"
        >
          <option value="en">English</option>
          <option value="hi">Hindi</option>
          <option value="es">Spanish</option>
          <option value="fr">French</option>
          <option value="de">German</option>
          <option value="ta">Tamil</option>
          <option value="bn">Bengali</option>
          <option value="ar">Arabic</option>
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
              placeholder="Add a comment... (use @username to mention)"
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

      {/* CAPTCHA prompt */}
      {captcha && (
        <div className="border rounded-lg p-4 bg-gray-50 space-y-2">
          <p className="text-sm font-medium">
            Verification required: you are posting too quickly.
          </p>
          <p className="text-sm">
            Solve: <span className="font-semibold">{captcha.question}</span>
          </p>
          <div className="flex gap-2">
            <Input
              value={captchaAnswer}
              onChange={(e) => setCaptchaAnswer(e.target.value)}
              placeholder="Your answer"
              className="max-w-[160px]"
            />
            <Button onClick={handleCaptchaSubmit} disabled={!captchaAnswer.trim()}>
              Verify and post
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-5">
        {topLevel.length === 0 ? (
          <p className="text-sm text-gray-500 italic">
            No comments yet. Be the first to comment!
          </p>
        ) : (
          topLevel.map((c) => renderComment(c, false))
        )}
      </div>
    </div>
  );
};

export default Comments;