namespace MiniCrm.Application.Users;

public sealed record UserResponse(Guid Id, string Name, string Email, bool Admin, bool Active);

public enum UserWriteError
{
    None,
    InvalidInput,
    NotFound,
    Unauthorized,
    Forbidden,
    DuplicateEmail,
    SelfRoleChange,
    SelfDeactivation,
    LastActiveAdmin,
    Conflict,
}

public sealed record UserWriteResult(UserWriteError Error, UserResponse? Data = null)
{
    public static UserWriteResult Success(UserResponse data)
    {
        return new UserWriteResult(UserWriteError.None, data);
    }

    public static UserWriteResult Failure(UserWriteError error)
    {
        return new UserWriteResult(error);
    }
}
